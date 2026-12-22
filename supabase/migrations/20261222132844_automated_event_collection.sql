-- Server-only ingestion, using the existing Vault secret and cron invocation.
alter table public.radar_sources
  add column adapter text,
  add column last_attempt_at timestamptz,
  add column last_status text,
  add column last_error text,
  add column consecutive_failures integer not null default 0;

alter table public.radar_events add column collector_managed boolean not null default false;

create table public.radar_collection_runs (
 id uuid primary key default gen_random_uuid(),
 source_id uuid not null references public.radar_sources(id),
 started_at timestamptz not null default now(), finished_at timestamptz,
 status text not null default 'running' check(status in ('running','success','partial','error','abandoned')),
 discovered integer not null default 0, published integer not null default 0,
 updated integer not null default 0, skipped integer not null default 0,
 errors jsonb not null default '[]'::jsonb
);
alter table public.radar_collection_runs enable row level security;
revoke all on public.radar_collection_runs from anon, authenticated;
grant all on public.radar_collection_runs to service_role;
create index radar_collection_runs_source_time on public.radar_collection_runs(source_id, started_at desc);

create table public.radar_event_origins (
 source_id uuid not null references public.radar_sources(id),
 source_url text not null,
 event_id uuid not null references public.radar_events(id),
 last_seen_at timestamptz not null default now(),
 missing_since timestamptz, missing_runs integer not null default 0,
 primary key(source_id,source_url)
);
alter table public.radar_event_origins enable row level security;
revoke all on public.radar_event_origins from anon, authenticated;
grant all on public.radar_event_origins to service_role;
create index radar_origins_event on public.radar_event_origins(event_id);

create or replace function public.radar_event_key(value text) returns text
language sql immutable set search_path='' as $$
 select trim(regexp_replace(regexp_replace(translate(lower(value),
 'áčďéěíňóřšťúůýž','acdeeinorstuuyz'),' v ddm$','','g'),'[^a-z0-9]+',' ','g'))
$$;
revoke all on function public.radar_event_key(text) from public;
grant execute on function public.radar_event_key(text) to service_role;

create function public.radar_collector_start(source uuid) returns uuid
language plpgsql set search_path='' as $$
declare run uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended(source::text,0));
 if exists(select 1 from public.radar_collection_runs where source_id=source and status='running' and started_at>now()-interval '10 minutes') then return null; end if;
 update public.radar_collection_runs set status='abandoned',finished_at=now() where source_id=source and status='running';
 insert into public.radar_collection_runs(source_id) values(source) returning id into run;
 update public.radar_sources set last_attempt_at=now() where id=source;
 return run;
end $$;
revoke all on function public.radar_collector_start(uuid) from public;
grant execute on function public.radar_collector_start(uuid) to service_role;

create function public.radar_collector_publish(source uuid,candidate jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare old public.radar_events; eid uuid; inserted boolean:=false;
 tstart timestamptz:=(candidate->>'starts_at')::timestamptz;
 tend timestamptz:=(candidate->>'ends_at')::timestamptz;
 title_key text:=public.radar_event_key(candidate->>'title');
 target_status text:=coalesce(candidate->>'status','published');
begin
 if not exists(select 1 from public.radar_sources where id=source and enabled and adapter is not null) then raise exception 'Disabled source'; end if;
 if nullif(candidate->>'venue','') is null or nullif(candidate->>'city','') is null or title_key='' or tstart is null or (tend is not null and tend<tstart) then raise exception 'Incomplete candidate'; end if;
 -- Allow only the configured site's URLs; no arbitrary client-supplied links.
 if not exists(select 1 from public.radar_sources s where s.id=source and split_part(candidate->>'source_url','/',3)=split_part(s.url,'/',3)) then raise exception 'Wrong source host'; end if;
 perform pg_advisory_xact_lock(hashtextextended(title_key||'|'||(candidate->>'city'),0));
 select e.* into old from public.radar_event_origins o join public.radar_events e on e.id=o.event_id where o.source_id=source and o.source_url=candidate->>'source_url' for update of e;
 if old.id is null then
  select * into old from public.radar_events e where
   replace(e.source_url,'/program-akci/','/akce/')=replace(candidate->>'source_url','/program-akci/','/akce/') limit 1 for update;
 end if;
 if old.id is null then
  select * into old from public.radar_events e
  where public.radar_event_key(e.title)=title_key and e.city=candidate->>'city' and e.kind='event'
   and (e.starts_at=tstart or
    ((e.practical->>'all_day')::boolean is true and (candidate->'practical'->>'all_day')::boolean is true
      and ((e.starts_at at time zone 'Europe/Prague')::date=(tstart at time zone 'Europe/Prague')::date
        or (e.ends_at at time zone 'Europe/Prague')::date=(tend at time zone 'Europe/Prague')::date)))
  order by e.created_at limit 1 for update;
 end if;
 -- Cancellation without a matching event must not create a new public entry.
 if old.id is null and target_status='cancelled' then return jsonb_build_object('action','skipped'); end if;
 if old.id is null then
  insert into public.radar_events(source_id,source_url,title,description,city,venue,latitude,longitude,kind,category,starts_at,ends_at,min_age,max_age,price_czk,environment,status,verified_at,practical,collector_managed)
  values(source,candidate->>'source_url',candidate->>'title',candidate->>'description',candidate->>'city',candidate->>'venue',
    (candidate->>'latitude')::float8,(candidate->>'longitude')::float8,'event',candidate->>'category',tstart,tend,
    (candidate->>'min_age')::smallint,(candidate->>'max_age')::smallint,(candidate->>'price_czk')::numeric,candidate->>'environment',target_status,now(),
    coalesce(candidate->'practical','{}'::jsonb)||jsonb_build_object('automatic_collection',true),true) returning id into eid;
  inserted:=true;
 else
  eid:=old.id;
  -- Keep the curated summary, image and practical notes. Refresh source facts.
  update public.radar_events e set
   title=case when e.practical->>'automatic_collection'='true' then candidate->>'title' else e.title end,
   source_id=coalesce(e.source_id,source),
   venue=candidate->>'venue', starts_at=tstart, ends_at=tend,
   latitude=case when candidate->>'latitude' is not null then (candidate->>'latitude')::float8 when e.venue=candidate->>'venue' then e.latitude else null end,
   longitude=case when candidate->>'longitude' is not null then (candidate->>'longitude')::float8 when e.venue=candidate->>'venue' then e.longitude else null end,
   min_age=(candidate->>'min_age')::smallint,max_age=(candidate->>'max_age')::smallint,
   price_czk=(candidate->>'price_czk')::numeric,environment=coalesce(candidate->>'environment',e.environment),
   status=case when e.status='cancelled' and not e.collector_managed then 'cancelled' else target_status end,
   practical=e.practical||coalesce(candidate->'practical','{}'::jsonb),verified_at=now(),collector_managed=true
  where id=eid;
 end if;
 insert into public.radar_event_origins(source_id,source_url,event_id) values(source,candidate->>'source_url',eid)
 on conflict(source_id,source_url) do update set event_id=excluded.event_id,last_seen_at=now(),missing_runs=0,missing_since=null;
 return jsonb_build_object('action',case when inserted then 'published' else 'updated' end,'event_id',eid);
end $$;
revoke all on function public.radar_collector_publish(uuid,jsonb) from public;
grant execute on function public.radar_collector_publish(uuid,jsonb) to service_role;

create function public.radar_collector_finish(run uuid,result jsonb,seen_urls jsonb) returns void
language plpgsql set search_path='' as $$
declare sid uuid;
begin
 select source_id into sid from public.radar_collection_runs where id=run and status='running' for update;
 if sid is null then raise exception 'Unknown or completed run'; end if;
 update public.radar_collection_runs set finished_at=now(),status=result->>'status',
  discovered=coalesce((result->>'discovered')::integer,0),published=coalesce((result->>'published')::integer,0),
  updated=coalesce((result->>'updated')::integer,0),skipped=coalesce((result->>'skipped')::integer,0),errors=coalesce(result->'errors','[]'::jsonb) where id=run;
 update public.radar_sources set last_status=result->>'status',
  last_checked_at=case when result->>'status'='success' then now() else last_checked_at end,
  consecutive_failures=case when result->>'status'='success' then 0 else consecutive_failures+1 end,
  last_error=case when result->>'status'='success' then null else left((result->'errors')::text,2000) end where id=sid;
 if result->>'status'='success' then
  update public.radar_event_origins set missing_runs=missing_runs+1,missing_since=coalesce(missing_since,now())
  where source_id=sid and not (source_url in (select jsonb_array_elements_text(seen_urls)));
  -- Absence is not cancellation. Withdraw only after repeated complete runs over 24h.
  update public.radar_events e set status='draft'
  where e.collector_managed and e.status='published' and exists(select 1 from public.radar_event_origins o where o.event_id=e.id)
   and not exists(select 1 from public.radar_event_origins o where o.event_id=e.id and
    (o.missing_runs<3 or o.missing_since>now()-interval '24 hours' or o.missing_since is null));
 end if;
 -- Do not continue advertising automatically managed entries if no source has verified them for 7 days.
 update public.radar_events set status='draft' where collector_managed and status='published' and verified_at<now()-interval '7 days';
 delete from public.radar_collection_runs where started_at<now()-interval '30 days';
end $$;
revoke all on function public.radar_collector_finish(uuid,jsonb,jsonb) from public;
grant execute on function public.radar_collector_finish(uuid,jsonb,jsonb) to service_role;

insert into public.radar_sources(name,url,enabled,adapter) values
 ('DDM Jindřichův Hradec','https://www.ddmjh.cz/akce',true,'ddm'),
 ('Kalendář města Jindřichův Hradec','https://www.jh.cz/redakce/index.php?lanG=cs&subakce=events',true,'city'),
 ('Muzeum Jindřichohradecka','https://mjh.cz/vystavy-a-akce',true,'museum'),
 ('Hvězdárna a planetárium Františka Nušla','https://www.planetariumjh.cz/program.html',true,'planetarium')
on conflict(url) do update set name=excluded.name,enabled=excluded.enabled,adapter=excluded.adapter;
