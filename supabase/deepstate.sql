-- DeepState: een eigen taalmodel dat op een gewone pc draait (docs/DEEPSTATE.md).
--
-- De site zet een vraag klaar, de pc haalt hem op en zet het antwoord terug.
-- De pc belt dus altijd zelf naar buiten: er hoeft geen poort open.
-- De pc bewijst wie hij is met een sleutel; hier staat alleen de sha256 daarvan.

-- Welke bot sprak er? Leeg = GEM of een mens. is_gem blijft "dit is een bot",
-- zodat een gewone gebruiker zich ook niet als DeepState kan voordoen.
alter table public.messages add column if not exists bot text;
alter table public.messages drop constraint if exists messages_bot_check;
alter table public.messages add constraint messages_bot_check
  check (bot is null or (bot = 'deepstate' and is_gem));

create table if not exists public.deepstate_host (
  id boolean primary key default true check (id),
  key_hash text not null,
  seen_at timestamptz
);

create table if not exists public.deepstate_jobs (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  message_id bigint references public.messages(id) on delete cascade,
  prompt text not null,
  temp real not null default 0.9,
  effort text not null default 'medium',
  created_at timestamptz not null default now(),
  claimed_at timestamptz
);
create index if not exists deepstate_jobs_user_idx on public.deepstate_jobs(user_id);
create index if not exists deepstate_jobs_message_idx on public.deepstate_jobs(message_id);

-- Niemand komt rechtstreeks bij deze tabellen, alleen via de functies hieronder.
alter table public.deepstate_host enable row level security;
alter table public.deepstate_jobs enable row level security;
revoke all on public.deepstate_host, public.deepstate_jobs from public, anon, authenticated;

-- Staat de pc aan? Hij meldt zich om de paar seconden.
create or replace function public.deepstate_online()
returns boolean language sql stable security definer set search_path to ''
as $$
  select coalesce((select seen_at > now() - interval '25 seconds' from public.deepstate_host), false);
$$;

-- Vraag stellen. Plaatst de vraag in de chat en zet hem klaar voor de pc.
-- Geeft false als de pc uit staat; dan wordt er niets geplaatst.
-- p_temp = gekheid (0,1 tot 2), p_effort = hoeveel hij lult.
create or replace function public.deepstate_ask(
  p_content text, p_prompt text, p_temp real default 0.9, p_effort text default 'medium')
returns boolean language plpgsql security definer set search_path to ''
as $$
declare
  me uuid := auth.uid();
  msg bigint;
begin
  if me is null then raise exception 'Log eerst in.'; end if;
  if exists (select 1 from public.chat_mutes where user_id = me and muted_until > now()) then
    raise exception 'Je bent gemute.';
  end if;
  if coalesce(btrim(p_prompt), '') = '' or coalesce(btrim(p_content), '') = '' then
    raise exception 'Typ na @deepstate ook je vraag.';
  end if;
  if char_length(p_content) > 1500 or char_length(p_prompt) > 1500 then
    raise exception 'Een chatbericht mag maximaal 1.500 tekens bevatten.';
  end if;
  if not public.deepstate_online() then return false; end if;

  insert into public.messages(user_id, content) values (me, p_content) returning id into msg;
  insert into public.deepstate_jobs(user_id, message_id, prompt, temp, effort) values (
    me, msg, p_prompt,
    case when p_temp between 0.1 and 2 then p_temp else 0.9 end,
    case when p_effort in ('low', 'medium', 'high', 'ultra', 'max', 'persistent') then p_effort else 'medium' end
  );
  return true;
end;
$$;

create or replace function public.deepstate__check(p_key text)
returns void language plpgsql stable security definer set search_path to ''
as $$
begin
  if not exists (
    select 1 from public.deepstate_host
    where key_hash = encode(extensions.digest(coalesce(p_key, ''), 'sha256'), 'hex')
  ) then
    raise exception 'Verkeerde sleutel.' using errcode = '42501';
  end if;
end;
$$;

-- De pc: "ik ben er, is er iets te doen?" Vragen ouder dan 2 minuten vervallen.
create or replace function public.deepstate_claim(p_key text)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare job public.deepstate_jobs;
begin
  perform public.deepstate__check(p_key);
  update public.deepstate_host set seen_at = now()
  where seen_at is null or seen_at < now() - interval '8 seconds';
  delete from public.deepstate_jobs where created_at < now() - interval '2 minutes';
  update public.deepstate_jobs set claimed_at = now()
  where id = (
    select id from public.deepstate_jobs where claimed_at is null
    order by id for update skip locked limit 1
  ) returning * into job;
  if job.id is null then return null; end if;
  return jsonb_build_object('id', job.id, 'prompt', job.prompt, 'temp', job.temp, 'effort', job.effort);
end;
$$;

-- De pc: "dit is het antwoord". Komt als DeepState in de chat.
create or replace function public.deepstate_answer(p_key text, p_job bigint, p_answer text)
returns boolean language plpgsql security definer set search_path to ''
as $$
declare job public.deepstate_jobs;
begin
  perform public.deepstate__check(p_key);
  delete from public.deepstate_jobs where id = p_job and claimed_at is not null returning * into job;
  if job.id is null or coalesce(btrim(p_answer), '') = '' then return false; end if;
  insert into public.messages(user_id, content, is_gem, bot, reply_to_message_id)
  values (job.user_id, left(btrim(p_answer), 1450), true, 'deepstate', job.message_id);
  return true;
end;
$$;

-- De pc: "ik ga uit". Dan staat hij meteen op niet beschikbaar.
create or replace function public.deepstate_bye(p_key text)
returns void language plpgsql security definer set search_path to ''
as $$
begin
  perform public.deepstate__check(p_key);
  update public.deepstate_host set seen_at = null where id;
end;
$$;

revoke execute on function public.deepstate_online(), public.deepstate_ask(text, text, real, text),
  public.deepstate__check(text), public.deepstate_claim(text),
  public.deepstate_answer(text, bigint, text), public.deepstate_bye(text)
  from public, anon, authenticated;
grant execute on function public.deepstate_online(), public.deepstate_ask(text, text, real, text) to authenticated;
-- De pc heeft geen account en komt binnen als anon; zonder de sleutel doen deze niets.
grant execute on function public.deepstate_claim(text), public.deepstate_answer(text, bigint, text),
  public.deepstate_bye(text) to anon;

-- De hash van de sleutel staat bewust niet in dit bestand. Nieuwe sleutel:
--   insert into public.deepstate_host(key_hash) values ('<hash die archief.py toont>')
--   on conflict (id) do update set key_hash = excluded.key_hash, seen_at = null;
