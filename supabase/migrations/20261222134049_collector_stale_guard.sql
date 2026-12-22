-- Independent of Edge Function availability: stale automatic offers must not stay public indefinitely.
select cron.schedule('radar-collector-stale-guard','25 * * * *',$command$
 update public.radar_events set status='draft'
 where collector_managed and status='published' and verified_at<now()-interval '7 days';
 update public.radar_collection_runs set status='abandoned',finished_at=now()
 where status='running' and started_at<now()-interval '10 minutes';
 delete from public.radar_collection_runs where started_at<now()-interval '30 days';
$command$);
