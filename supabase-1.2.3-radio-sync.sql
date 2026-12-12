-- HET ARCHIEF 1.2.3: centrale Supabase-klok voor alle radio-clients
-- Voer eenmalig uit in Supabase SQL Editor.
begin;

create or replace function public.archive_get_radio_sync()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  st public.radio_state%rowtype;
  server_time timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Log eerst in.' using errcode = '28000';
  end if;
  server_time := clock_timestamp();
  select * into st from public.radio_state where id = 1;
  if not found then
    raise exception 'Radio-status ontbreekt.';
  end if;
  return jsonb_build_object('server_now', server_time, 'state', to_jsonb(st));
end;
$$;

revoke all on function public.archive_get_radio_sync() from public, anon;
grant execute on function public.archive_get_radio_sync() to authenticated;
commit;
