-- Het Archief: Schizo Voetbal. Dossiers written by Gemini, kept for everybody. Safe to run again.
-- Reading is open to every member. Writing only happens through functions/schizo-voetbal.
begin;

create table if not exists public.schizo_dossiers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  match text not null check (char_length(match) between 1 and 80),
  decade text not null check (char_length(decade) <= 20),
  obsession text not null check (char_length(obsession) between 1 and 60),
  length text not null check (length in ('kort', 'middel', 'lang')),
  body jsonb not null
);
create index if not exists schizo_dossiers_new on public.schizo_dossiers (created_at desc);
create index if not exists schizo_dossiers_user on public.schizo_dossiers (user_id);
create table if not exists public.schizo_calls (
  user_id uuid not null references public.profiles(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists schizo_calls_at on public.schizo_calls (at);
create index if not exists schizo_calls_user on public.schizo_calls (user_id);

alter table public.schizo_dossiers enable row level security;
alter table public.schizo_calls enable row level security;
revoke all on public.schizo_dossiers, public.schizo_calls from public, anon, authenticated;
grant select, delete on public.schizo_dossiers to authenticated;
grant select, insert, delete on public.schizo_dossiers to service_role;

drop policy if exists "Members read dossiers" on public.schizo_dossiers;
create policy "Members read dossiers" on public.schizo_dossiers for select to authenticated using (true);
drop policy if exists "Writers and admins remove dossiers" on public.schizo_dossiers;
create policy "Writers and admins remove dossiers" on public.schizo_dossiers for delete to authenticated
  using (user_id = (select auth.uid()) or (select public.archive_is_admin()));

-- May this member order a dossier now? The limits keep enough Gemini left for the chat and
-- the games. Counted apart from the dossiers, so throwing one away does not buy a new one.
create or replace function public.schizo__claim(p_user uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
begin
  if exists (select 1 from public.chat_mutes m where m.user_id = p_user and m.muted_until > now()) then return 'muted'; end if;
  perform pg_advisory_xact_lock(724403);
  delete from public.schizo_calls where at < now() - interval '1 day';
  if (select count(*) from public.schizo_calls where user_id = p_user and at > now() - interval '5 minutes') >= 3 then return 'slow_down'; end if;
  if (select count(*) from public.schizo_calls where user_id = p_user) >= 20 or (select count(*) from public.schizo_calls) >= 100 then return 'enough_today'; end if;
  insert into public.schizo_calls (user_id) values (p_user);
  return 'ok';
end $$;
revoke all on function public.schizo__claim(uuid) from public, anon, authenticated;
grant execute on function public.schizo__claim(uuid) to service_role;
commit;
