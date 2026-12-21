-- Backward-compatible metadata for verified visitor information.
alter table public.radar_events
add column if not exists practical jsonb not null default '{}'::jsonb
check (jsonb_typeof(practical) = 'object');
