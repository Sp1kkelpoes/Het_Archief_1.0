-- Het Archief: herstel rechten voor radio-synchronisatie
-- Veilig opnieuw uit te voeren in Supabase SQL Editor.

begin;

grant usage on schema public to authenticated;

-- Ingelogde gebruikers mogen de gedeelde radio-status uitlezen.
grant select on table public.radio_state to authenticated;

-- De sync-RPC gebruikt SECURITY DEFINER en controleert zelf auth.uid().
revoke all on function public.archive_get_radio_sync() from public, anon;
grant execute on function public.archive_get_radio_sync() to authenticated;

commit;
