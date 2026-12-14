-- HET ARCHIEF 3.5 - custom community tag styles and Watchroom stale-video recovery
begin;

-- Custom tag gradients are stored separately from the existing flat tag colors.
alter table public.profiles
  add column if not exists profile_tag_styles jsonb not null default '{}'::jsonb;

drop function if exists public.archive_admin_set_profile_tags(uuid,text[],jsonb);

create or replace function public.archive_admin_set_profile_tags(
  p_target_user_id uuid,
  p_tags text[],
  p_colors jsonb default '{}'::jsonb,
  p_styles jsonb default '{}'::jsonb
) returns text[]
language plpgsql
security definer
set search_path = public
as $$
declare
  cleaned text[];
  clean_colors jsonb := '{}'::jsonb;
  clean_styles jsonb := '{}'::jsonb;
  item record;
  preset text;
begin
  if not public.archive_is_admin() then raise exception 'Geen toestemming.'; end if;
  if not exists(select 1 from public.profiles where id=p_target_user_id) then raise exception 'Gebruiker niet gevonden.'; end if;
  if exists(select 1 from public.profiles where id=p_target_user_id and role in ('owner','admin'))
     and not public.archive_is_owner() then
    raise exception 'Alleen de owner kan tags van owner- en adminprofielen beheren.';
  end if;

  select coalesce(array_agg(tag order by ord), '{}'::text[]) into cleaned
  from (
    select distinct on (lower(trim(raw))) left(trim(raw),24) as tag, ord
    from unnest(coalesce(p_tags,'{}'::text[])) with ordinality as x(raw,ord)
    where trim(raw) <> '' and length(trim(raw)) <= 24
    order by lower(trim(raw)), ord
  ) t;
  if cardinality(cleaned)>8 then raise exception 'Maximaal 8 tags per gebruiker.'; end if;

  if jsonb_typeof(coalesce(p_colors,'{}'::jsonb)) <> 'object'
     or jsonb_typeof(coalesce(p_styles,'{}'::jsonb)) <> 'object' then
    raise exception 'Ongeldige tag-opmaak.';
  end if;

  for item in select key,value from jsonb_each_text(coalesce(p_colors,'{}'::jsonb)) loop
    if item.key = any(cleaned) and item.value ~ '^#[0-9A-Fa-f]{6}$' then
      clean_colors := clean_colors || jsonb_build_object(item.key,item.value);
    elsif item.key = any(cleaned) then
      raise exception 'Ongeldige kleur voor tag %.', item.key;
    end if;
  end loop;

  for item in select key,value from jsonb_each(coalesce(p_styles,'{}'::jsonb)) loop
    if item.key = any(cleaned) then
      preset := item.value->>'preset';
      if preset in ('rainbow','fire','ocean','gold','neon','ice') then
        clean_styles := clean_styles || jsonb_build_object(item.key,jsonb_build_object('preset',preset));
      elsif preset = 'custom' then
        if jsonb_typeof(item.value->'colors') is distinct from 'array' or coalesce(jsonb_array_length(item.value->'colors'),0) <> 3 then
          raise exception 'Een eigen gradient moet precies drie kleuren hebben.';
        end if;
        if exists(select 1 from jsonb_array_elements_text(item.value->'colors') c(value) where value !~ '^#[0-9A-Fa-f]{6}

  update public.profiles
     set profile_tags=cleaned, profile_tag_colors=clean_colors,
         profile_tag_styles=clean_styles, updated_at=now()
   where id=p_target_user_id;
  return cleaned;
end;
$$;

revoke all on function public.archive_admin_set_profile_tags(uuid,text[],jsonb,jsonb) from public,anon;
grant execute on function public.archive_admin_set_profile_tags(uuid,text[],jsonb,jsonb) to authenticated;

-- Keep the measured media duration so the shared queue can advance even when
-- nobody has the Watchroom open at the moment the video ends.
alter table public.watchroom_queue
  add column if not exists duration_seconds integer
  check (duration_seconds is null or duration_seconds between 1 and 86400);

create or replace function public.watchroom_report_duration(
  p_item_id uuid,
  p_duration_seconds integer
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare current_id uuid;
begin
  if auth.uid() is null then raise exception 'Je moet ingelogd zijn.'; end if;
  if p_duration_seconds is null or p_duration_seconds not between 1 and 86400 then
    raise exception 'Ongeldige videoduur.';
  end if;
  select current_item_id into current_id
    from public.watchroom_state where id=1 for update;
  if current_id is distinct from p_item_id then return; end if;
  update public.watchroom_queue
     set duration_seconds=p_duration_seconds
   where id=p_item_id and status='current';
end;
$$;

create or replace function public.watchroom_snapshot()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_row jsonb;
  queue_rows jsonb;
  online_total integer;
  vote_total integer;
  needed integer;
  state_row public.watchroom_state%rowtype;
  current_item public.watchroom_queue%rowtype;
  next_row public.watchroom_queue%rowtype;
begin
  if auth.uid() is null then raise exception 'Je moet ingelogd zijn.'; end if;

  select * into state_row from public.watchroom_state where id=1 for update;
  if not found then raise exception 'Watchroom-status ontbreekt.'; end if;

  if state_row.current_item_id is not null then
    select * into current_item from public.watchroom_queue where id=state_row.current_item_id;
    if found and current_item.duration_seconds is not null and state_row.started_at is not null
       and clock_timestamp() >= state_row.started_at
          + make_interval(secs => current_item.duration_seconds + 2) then
      update public.watchroom_queue set status='played' where id=current_item.id;
      select * into next_row from public.watchroom_queue
       where status='pending' order by shuffle_order limit 1 for update;
      if next_row.id is not null then
        update public.watchroom_queue set status='current' where id=next_row.id;
      end if;
      update public.watchroom_state
         set current_item_id=next_row.id,
             started_at=case when next_row.id is null then null else clock_timestamp() end
       where id=1 returning * into state_row;
      delete from public.watchroom_votes where item_id=current_item.id;
    end if;
  end if;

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

revoke all on function public.watchroom_report_duration(uuid,integer) from public,anon;
grant execute on function public.watchroom_report_duration(uuid,integer) to authenticated;
revoke all on function public.watchroom_snapshot() from public,anon;
grant execute on function public.watchroom_snapshot() to authenticated;

commit;
) then
          raise exception 'Ongeldige kleur in gradient voor tag %.', item.key;
        end if;
        if coalesce((item.value->>'angle')::integer,90) not between 0 and 360 then
          raise exception 'Ongeldige gradienthoek voor tag %.', item.key;
        end if;
        clean_styles := clean_styles || jsonb_build_object(item.key,jsonb_build_object('preset','custom','colors',item.value->'colors','angle',coalesce((item.value->>'angle')::integer,90)));
      else raise exception 'Ongeldige stijl voor tag %.', item.key;
      end if;
    end if;
  end loop;

  update public.profiles
     set profile_tags=cleaned, profile_tag_colors=clean_colors,
         profile_tag_styles=clean_styles, updated_at=now()
   where id=p_target_user_id;
  return cleaned;
end;
$$;

revoke all on function public.archive_admin_set_profile_tags(uuid,text[],jsonb,jsonb) from public,anon;
grant execute on function public.archive_admin_set_profile_tags(uuid,text[],jsonb,jsonb) to authenticated;

-- Keep the measured media duration so the shared queue can advance even when
-- nobody has the Watchroom open at the moment the video ends.
alter table public.watchroom_queue
  add column if not exists duration_seconds integer
  check (duration_seconds is null or duration_seconds between 1 and 86400);

create or replace function public.watchroom_report_duration(
  p_item_id uuid,
  p_duration_seconds integer
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare current_id uuid;
begin
  if auth.uid() is null then raise exception 'Je moet ingelogd zijn.'; end if;
  if p_duration_seconds is null or p_duration_seconds not between 1 and 86400 then
    raise exception 'Ongeldige videoduur.';
  end if;
  select current_item_id into current_id
    from public.watchroom_state where id=1 for update;
  if current_id is distinct from p_item_id then return; end if;
  update public.watchroom_queue
     set duration_seconds=p_duration_seconds
   where id=p_item_id and status='current';
end;
$$;

create or replace function public.watchroom_snapshot()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_row jsonb;
  queue_rows jsonb;
  online_total integer;
  vote_total integer;
  needed integer;
  state_row public.watchroom_state%rowtype;
  current_item public.watchroom_queue%rowtype;
  next_row public.watchroom_queue%rowtype;
begin
  if auth.uid() is null then raise exception 'Je moet ingelogd zijn.'; end if;

  select * into state_row from public.watchroom_state where id=1 for update;
  if not found then raise exception 'Watchroom-status ontbreekt.'; end if;

  if state_row.current_item_id is not null then
    select * into current_item from public.watchroom_queue where id=state_row.current_item_id;
    if found and current_item.duration_seconds is not null and state_row.started_at is not null
       and clock_timestamp() >= state_row.started_at
          + make_interval(secs => current_item.duration_seconds + 2) then
      update public.watchroom_queue set status='played' where id=current_item.id;
      select * into next_row from public.watchroom_queue
       where status='pending' order by shuffle_order limit 1 for update;
      if next_row.id is not null then
        update public.watchroom_queue set status='current' where id=next_row.id;
      end if;
      update public.watchroom_state
         set current_item_id=next_row.id,
             started_at=case when next_row.id is null then null else clock_timestamp() end
       where id=1 returning * into state_row;
      delete from public.watchroom_votes where item_id=current_item.id;
    end if;
  end if;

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

revoke all on function public.watchroom_report_duration(uuid,integer) from public,anon;
grant execute on function public.watchroom_report_duration(uuid,integer) to authenticated;
revoke all on function public.watchroom_snapshot() from public,anon;
grant execute on function public.watchroom_snapshot() to authenticated;

commit;
