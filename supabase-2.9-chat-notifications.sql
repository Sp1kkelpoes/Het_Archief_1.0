-- Het Archief 2.9: chatmeldingen voor replies en @mentions
-- Voer eenmalig uit in Supabase SQL Editor. Veilig opnieuw uitvoerbaar.
begin;

create or replace function public.archive_notify_chat_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  sender_name text;
  reply_name text;
  mentioned record;
  clean_content text;
begin
  if new.user_id is null then return new; end if;

  select coalesce(username, 'Een gebruiker') into sender_name
  from public.profiles where id = new.user_id;

  -- Melding bij antwoord op een bestaand chatbericht.
  if new.reply_to_message_id is not null then
    select m.user_id, coalesce(p.username, 'Een gebruiker')
      into mentioned
    from public.messages m
    left join public.profiles p on p.id = m.user_id
    where m.id = new.reply_to_message_id;

    if mentioned.user_id is not null and mentioned.user_id <> new.user_id then
      insert into public.notifications(user_id,kind,title,message)
      values(mentioned.user_id,'social','Nieuw antwoord',
        left(sender_name,24) || ' heeft op je chatbericht gereageerd.');
    end if;
  end if;

  -- Melding voor iedere gebruiker die expliciet met @gebruikersnaam genoemd is.
  clean_content := coalesce(new.content, '');
  if clean_content <> '' then
    for mentioned in
      select p.id, p.username
      from public.profiles p
      where p.id <> new.user_id
        and coalesce(p.username,'') <> ''
        and clean_content ~* (
          '(^|[^[:alnum:]_])@' ||
          regexp_replace(lower(p.username), '([^a-z0-9_])', E'\\\\1', 'g') ||
          '([^[:alnum:]_]|$)'
        )
    loop
      insert into public.notifications(user_id,kind,title,message)
      values(mentioned.id,'social','Je bent genoemd in de chat',
        left(sender_name,24) || ' heeft je genoemd: ' || left(clean_content,180));
    end loop;
  end if;

  return new;
end;
$$;

drop trigger if exists archive_chat_activity_notifications on public.messages;
create trigger archive_chat_activity_notifications
after insert on public.messages
for each row execute function public.archive_notify_chat_activity();

grant execute on function public.archive_notify_chat_activity() to authenticated;
commit;
