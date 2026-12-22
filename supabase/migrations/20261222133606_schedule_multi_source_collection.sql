-- One bounded invocation per source; credentials remain in Vault, never in the app/repository.
select cron.unschedule(jobid) from cron.job where jobname='radar-collector-every-two-hours';
do $$
declare item record;
begin
 for item in select * from (values ('ddm','0 */2 * * *'),('city','5 */2 * * *'),('museum','10 */2 * * *'),('planetarium','15 */2 * * *')) as jobs(adapter,schedule)
 loop
  perform cron.schedule('radar-collector-'||item.adapter,item.schedule,
   format($command$select net.http_post(
    url:='https://tyvwhyobokwbwiapdoew.supabase.co/functions/v1/radar-collector',
    headers:=jsonb_build_object('Content-Type','application/json','x-radar-secret',
      (select decrypted_secret from vault.decrypted_secrets where name='radar_cron_secret')),
    body:=jsonb_build_object('source',%L),timeout_milliseconds:=120000);$command$,item.adapter));
 end loop;
end $$;
