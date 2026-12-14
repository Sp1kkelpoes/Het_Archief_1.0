-- Het Archief Watchroom: gedeelde YouTube- en MP4-wachtrij
create table if not exists public.watchroom_queue (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  provider text not null check (provider in ('youtube','mp4')),
  added_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  shuffle_order double precision not null default random(),
  status text not null default 'pending' check (status in ('pending','current','played'))
);
create index if not exists watchroom_queue_pending_idx on public.watchroom_queue(status, created_at);

create table if not exists public.watchroom_state (
  id integer primary key check (id = 1),
  current_item_id uuid references public.watchroom_queue(id) on delete set null,
  started_at timestamptz
);
insert into public.watchroom_state(id) values (1) on conflict (id) do nothing;

create table if not exists public.watchroom_presence (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_seen timestamptz not null default now()
);
create table if not exists public.watchroom_votes (
  item_id uuid not null references public.watchroom_queue(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(item_id,user_id)
);

alter table public.watchroom_queue enable row level security;
alter table public.watchroom_state enable row level security;
alter table public.watchroom_presence enable row level security;
alter table public.watchroom_votes enable row level security;

drop policy if exists "watchroom queue readable by signed in" on public.watchroom_queue;
create policy "watchroom queue readable by signed in" on public.watchroom_queue for select to authenticated using (true);
drop policy if exists "watchroom state readable by signed in" on public.watchroom_state;
create policy "watchroom state readable by signed in" on public.watchroom_state for select to authenticated using (true);

revoke all on public.watchroom_queue, public.watchroom_state, public.watchroom_presence, public.watchroom_votes from anon, authenticated;
grant select on public.watchroom_queue, public.watchroom_state to authenticated;

create or replace function public.watchroom_heartbeat()
returns void language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Je moet ingelogd zijn.'; end if;
  insert into public.watchroom_presence(user_id,last_seen) values(auth.uid(),now())
  on conflict(user_id) do update set last_seen=excluded.last_seen;
end;
$$;

create or replace function public.watchroom_add_video(p_url text)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  clean_url text := btrim(p_url);
  source text;
  added public.watchroom_queue%rowtype;
  current_id uuid;
begin
  if auth.uid() is null then raise exception 'Je moet ingelogd zijn.'; end if;
  if length(clean_url) > 2000 then raise exception 'Link is te lang.'; end if;
  if clean_url ~* '^https?://(www\.)?(youtube\.com/watch\?v=[A-Za-z0-9_-]{11}(&[^ ]*)?|youtu\.be/[A-Za-z0-9_-]{11}([?&][^ ]*)?|www\.youtube\.com/embed/[A-Za-z0-9_-]{11}([?&][^ ]*)?)$' then
    source := 'youtube';
  elsif clean_url ~* '^https?://[^ ]+\.mp4([?][^ ]*)?$' then
    source := 'mp4';
  else
    raise exception 'Gebruik een geldige YouTube-link of directe MP4-link.';
  end if;

  insert into public.watchroom_queue(url,provider,added_by) values(clean_url,source,auth.uid()) returning * into added;
  select current_item_id into current_id from public.watchroom_state where id=1 for update;
  if current_id is null then
    update public.watchroom_queue set status='current' where id=added.id;
    update public.watchroom_state set current_item_id=added.id, started_at=now() where id=1;
    added.status := 'current';
  end if;
  return to_jsonb(added);
end;
$$;

create or replace function public.watchroom_snapshot()
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  current_row jsonb;
  queue_rows jsonb;
  online_total integer;
  vote_total integer;
  needed integer;
begin
  if auth.uid() is null then raise exception 'Je moet ingelogd zijn.'; end if;
  select jsonb_build_object('item',to_jsonb(q),'started_at',s.started_at)
    into current_row
    from public.watchroom_state s
    left join public.watchroom_queue q on q.id=s.current_item_id
   where s.id=1;
  select coalesce(jsonb_agg(to_jsonb(q) order by q.shuffle_order), '[]'::jsonb)
    into queue_rows from public.watchroom_queue q where q.status='pending';
  select count(*)::integer into online_total from public.site_admissions where last_seen > clock_timestamp()-interval '75 seconds';
  select count(*)::integer into vote_total from public.watchroom_votes v join public.watchroom_state s on s.current_item_id=v.item_id where s.id=1;
  needed := greatest(1,floor(greatest(online_total,1)/2.0)::integer + 1);
  return jsonb_build_object('current',current_row,'queue',queue_rows,'online',online_total,'votes',vote_total,'needed',needed);
end;
$$;

create or replace function public.watchroom_vote_skip(p_item_id uuid)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  current_id uuid;
  online_total integer;
  vote_total integer;
  needed integer;
  next_row public.watchroom_queue%rowtype;
  did_advance boolean := false;
begin
  if auth.uid() is null then raise exception 'Je moet ingelogd zijn.'; end if;
  perform 1 from public.watchroom_state where id=1 for update;
  select current_item_id into current_id from public.watchroom_state where id=1;
  if current_id is distinct from p_item_id then raise exception 'Deze video is niet meer actief.'; end if;
  insert into public.watchroom_votes(item_id,user_id) values(p_item_id,auth.uid()) on conflict do nothing;
  select count(*)::integer into online_total from public.site_admissions where last_seen > clock_timestamp()-interval '75 seconds';
  online_total := greatest(online_total,1);
  needed := greatest(1,floor(online_total/2.0)::integer + 1);
  select count(*)::integer into vote_total from public.watchroom_votes where item_id=p_item_id;
  if vote_total >= needed then
    update public.watchroom_queue set status='played' where id=p_item_id;
    select * into next_row from public.watchroom_queue where status='pending' order by shuffle_order limit 1;
    if next_row.id is not null then
      update public.watchroom_queue set status='current' where id=next_row.id;
    end if;
    update public.watchroom_state set current_item_id=next_row.id, started_at=case when next_row.id is null then null else now() end where id=1;
    delete from public.watchroom_votes where item_id=p_item_id;
    did_advance := true;
  end if;
  return jsonb_build_object('votes',vote_total,'needed',needed,'online',online_total,'advanced',did_advance);
end;
$$;

create or replace function public.watchroom_advance_ended(p_item_id uuid)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  current_id uuid;
  next_row public.watchroom_queue%rowtype;
begin
  if auth.uid() is null then raise exception 'Je moet ingelogd zijn.'; end if;
  perform 1 from public.watchroom_state where id=1 for update;
  select current_item_id into current_id from public.watchroom_state where id=1;
  if current_id is distinct from p_item_id then
    return jsonb_build_object('advanced',false);
  end if;
  update public.watchroom_queue set status='played' where id=p_item_id;
  select * into next_row from public.watchroom_queue where status='pending' order by shuffle_order limit 1;
  if next_row.id is not null then update public.watchroom_queue set status='current' where id=next_row.id; end if;
  update public.watchroom_state set current_item_id=next_row.id, started_at=case when next_row.id is null then null else now() end where id=1;
  delete from public.watchroom_votes where item_id=p_item_id;
  return jsonb_build_object('advanced',true);
end;
$$;

revoke all on function public.watchroom_heartbeat() from public, anon;
revoke all on function public.watchroom_add_video(text) from public, anon;
revoke all on function public.watchroom_snapshot() from public, anon;
revoke all on function public.watchroom_vote_skip(uuid) from public, anon;
revoke all on function public.watchroom_advance_ended(uuid) from public, anon;
grant execute on function public.watchroom_advance_ended(uuid) to authenticated;
grant execute on function public.watchroom_heartbeat() to authenticated;
grant execute on function public.watchroom_add_video(text) to authenticated;
grant execute on function public.watchroom_snapshot() to authenticated;
grant execute on function public.watchroom_vote_skip(uuid) to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.watchroom_queue;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.watchroom_state;
exception when duplicate_object then null;
end $$;
