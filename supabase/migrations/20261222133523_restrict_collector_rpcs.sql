-- Supabase default privileges can explicitly grant API roles in addition to PUBLIC.
revoke all on function public.radar_event_key(text) from anon, authenticated;
revoke all on function public.radar_collector_start(uuid) from anon, authenticated;
revoke all on function public.radar_collector_publish(uuid,jsonb) from anon, authenticated;
revoke all on function public.radar_collector_finish(uuid,jsonb,jsonb) from anon, authenticated;
