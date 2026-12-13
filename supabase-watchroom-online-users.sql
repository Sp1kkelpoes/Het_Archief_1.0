-- Het Archief Watchroom: gebruik de globale online gebruikers van Het Archief
-- Voer dit bestand één keer uit in Supabase SQL Editor.
-- archive_admit_user() houdt site_admissions.last_seen bij voor alle ingelogde accounts.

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
  select count(*)::integer into online_total
    from public.site_admissions
   where last_seen > clock_timestamp()-interval '75 seconds';
  select count(*)::integer into vote_total
    from public.watchroom_votes v
    join public.watchroom_state s on s.current_item_id=v.item_id
   where s.id=1;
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

  insert into public.watchroom_votes(item_id,user_id)
  values(p_item_id,auth.uid()) on conflict do nothing;

  -- Count all currently admitted users across the entire site, not only
  -- people who happen to have opened the Watchroom page.
  select count(*)::integer into online_total
    from public.site_admissions
   where last_seen > clock_timestamp()-interval '75 seconds';
  online_total := greatest(online_total,1);
  needed := greatest(1,floor(online_total/2.0)::integer + 1);

  select count(*)::integer into vote_total
    from public.watchroom_votes
   where item_id=p_item_id;

  if vote_total >= needed then
    update public.watchroom_queue set status='played' where id=p_item_id;
    select * into next_row from public.watchroom_queue
     where status='pending' order by shuffle_order limit 1;
    if next_row.id is not null then
      update public.watchroom_queue set status='current' where id=next_row.id;
    end if;
    update public.watchroom_state
       set current_item_id=next_row.id,
           started_at=case when next_row.id is null then null else now() end
     where id=1;
    delete from public.watchroom_votes where item_id=p_item_id;
    did_advance := true;
  end if;
  return jsonb_build_object('votes',vote_total,'needed',needed,'online',online_total,'advanced',did_advance);
end;
$$;

revoke all on function public.watchroom_snapshot() from public, anon;
revoke all on function public.watchroom_vote_skip(uuid) from public, anon;
grant execute on function public.watchroom_snapshot() to authenticated;
grant execute on function public.watchroom_vote_skip(uuid) to authenticated;
