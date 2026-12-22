-- Transactional integration checks. Nothing from this test is committed.
begin;
do $$
declare sid uuid; other_source uuid; first_result jsonb; second_result jsonb; eid uuid; run uuid; candidate jsonb;
begin
 if has_function_privilege('anon','public.radar_collector_publish(uuid,jsonb)','execute')
  or has_function_privilege('authenticated','public.radar_collector_start(uuid)','execute') then raise exception 'Ingestion RPC exposed to public clients'; end if;
 insert into public.radar_sources(name,url,enabled,adapter)
 values('Integration check','https://www.ddmjh.cz/akce?integration-check',true,'ddm') returning id into sid;
 insert into public.radar_sources(name,url,enabled,adapter)
 values('Integration check','https://www.jh.cz/redakce/?integration-check',true,'city') returning id into other_source;
 candidate:=jsonb_build_object('source_url','https://www.ddmjh.cz/akce/999999999-integration-check',
  'title','Interní test sběru 999999999','city','Jindřichův Hradec','venue','Testovací místo',
  'description','Integration check; rolled back.','kind','event','category','Kultura',
  'starts_at',now()+interval '2 days','ends_at',now()+interval '2 days 1 hour','practical','{}'::jsonb);
 first_result:=public.radar_collector_publish(sid,candidate);
 eid:=(first_result->>'event_id')::uuid;
 second_result:=public.radar_collector_publish(sid,candidate);
 if eid<>(second_result->>'event_id')::uuid or second_result->>'action'<>'updated' then raise exception 'Import not idempotent'; end if;
 second_result:=public.radar_collector_publish(other_source,candidate||jsonb_build_object('source_url','https://www.jh.cz/dre-cs/999999999-integration-check.html'));
 if eid<>(second_result->>'event_id')::uuid then raise exception 'Cross-source duplicate'; end if;
 if (select count(*) from public.radar_event_origins where event_id=eid)<>2 then raise exception 'Missing origin aliases'; end if;
 perform public.radar_collector_publish(sid,candidate||jsonb_build_object('status','cancelled'));
 if (select status from public.radar_events where id=eid)<>'cancelled' then raise exception 'Cancellation not propagated'; end if;
 perform public.radar_collector_publish(sid,candidate);
 if (select status from public.radar_events where id=eid)<>'published' then raise exception 'Reinstatement failed'; end if;
 run:=public.radar_collector_start(sid);
 if public.radar_collector_start(sid) is not null then raise exception 'Overlapping runs not locked'; end if;
 perform public.radar_collector_finish(run,'{"status":"error","errors":[{"error":"Simulated outage"}]}'::jsonb,'[]'::jsonb);
 if (select consecutive_failures from public.radar_sources where id=sid)<1 then raise exception 'Failure not recorded'; end if;
 update public.radar_event_origins set missing_runs=3,missing_since=now()-interval '25 hours' where event_id=eid;
 run:=public.radar_collector_start(sid);
 perform public.radar_collector_finish(run,'{"status":"success"}'::jsonb,'[]'::jsonb);
 if (select status from public.radar_events where id=eid)<>'draft' then raise exception 'Missing event not withdrawn'; end if;
 perform public.radar_collector_publish(sid,candidate);
 if (select status from public.radar_events where id=eid)<>'published' then raise exception 'Rediscovered event not published'; end if;
end $$;
rollback;
