create or replace function public.radar_event_key(value text) returns text
language sql immutable set search_path='' as $$
 select regexp_replace(regexp_replace(trim(regexp_replace(translate(lower(value),
 'áčďéěíňóřšťúůýž','acdeeinorstuuyz'),'[^a-z0-9]+',' ','g')),' v ddm$',''),' vystava$','')
$$;
revoke all on function public.radar_event_key(text) from public,anon,authenticated;
grant execute on function public.radar_event_key(text) to service_role;
create or replace function public.radar_collector_publish(source uuid,candidate jsonb) returns jsonb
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
 -- A direct organiser's facts take precedence over a municipal secondary listing.
 if old.id is not null and exists(select 1 from public.radar_sources where id=source and adapter='city')
   and exists(select 1 from public.radar_sources where id=old.source_id and adapter in ('museum','ddm','planetarium')) then
  insert into public.radar_event_origins(source_id,source_url,event_id) values(source,candidate->>'source_url',old.id)
  on conflict(source_id,source_url) do update set event_id=excluded.event_id,last_seen_at=now(),missing_runs=0,missing_since=null;
  return jsonb_build_object('action','updated','event_id',old.id,'secondary_source',true);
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


revoke all on function public.radar_collector_publish(uuid,jsonb) from anon,authenticated;
-- Withdraw two false family-title matches discovered during the first live run.
update public.radar_events set status='draft' where practical->>'automatic_collection'='true'
 and source_url in ('https://www.jh.cz/dre-cs/9366-neco-jako-rodina.html','https://www.jh.cz/dre-cs/9367-neco-jako-rodina.html');
-- Preserve both source aliases and the stable original event ID when merging the exhibition.
update public.radar_event_origins o set event_id=canonical.id
from public.radar_events duplicate, public.radar_events canonical
where o.event_id=duplicate.id and duplicate.title='Zapomenutý pravěk - výstava'
 and canonical.title='Zapomenutý pravěk' and duplicate.collector_managed and canonical.collector_managed;
update public.radar_events set status='draft' where title='Zapomenutý pravěk - výstava' and collector_managed;
