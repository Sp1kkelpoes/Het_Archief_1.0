-- Het Archief 2.4: profieluitsnedes en rechten voor opslaan
begin;

alter table public.profiles
  add column if not exists avatar_position text not null default '50% 50%',
  add column if not exists banner_position text not null default '50% 50%';

-- 1.7 beperkte profielrechten, maar de cropvelden moeten ook opgeslagen kunnen worden.
revoke update on public.profiles from authenticated;
grant update (username,bio,avatar_url,banner_url,avatar_position,banner_position,updated_at)
  on public.profiles to authenticated;

commit;
