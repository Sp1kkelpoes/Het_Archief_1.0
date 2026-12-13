-- Het Archief 2.2: sociale meldingen en realtime notificaties
-- Veilig opnieuw uitvoerbaar. Vereist de bestaande migraties 1.5, 1.7 en 2.0.

begin;

create or replace function public.archive_notify_friend_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare actor_name text;
begin
  select coalesce(username,'Een gebruiker') into actor_name
  from public.profiles where id = case when TG_OP = 'INSERT' then NEW.sender_id else NEW.receiver_id end;

  if TG_OP = 'INSERT' and NEW.status = 'pending' then
    insert into public.notifications(user_id,kind,title,message)
    values(NEW.receiver_id,'social','Nieuw vriendschapsverzoek',
      coalesce(actor_name,'Een gebruiker') || ' wil vrienden met je worden.');
  elsif TG_OP = 'UPDATE' and OLD.status is distinct from NEW.status and NEW.status = 'accepted' then
    insert into public.notifications(user_id,kind,title,message)
    values(NEW.sender_id,'social','Vriendschapsverzoek geaccepteerd',
      coalesce(actor_name,'Een gebruiker') || ' heeft je vriendschapsverzoek geaccepteerd.');
  end if;
  return NEW;
end;
$$;

drop trigger if exists archive_friend_request_notification on public.friend_requests;
create trigger archive_friend_request_notification
after insert or update of status on public.friend_requests
for each row execute function public.archive_notify_friend_request();

create or replace function public.archive_notify_new_follower()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare actor_name text;
begin
  select coalesce(username,'Een gebruiker') into actor_name
  from public.profiles where id = NEW.follower_id;

  insert into public.notifications(user_id,kind,title,message)
  values(NEW.following_id,'social','Nieuwe volger',
    coalesce(actor_name,'Een gebruiker') || ' volgt je nu.');
  return NEW;
end;
$$;

drop trigger if exists archive_new_follower_notification on public.user_follows;
create trigger archive_new_follower_notification
after insert on public.user_follows
for each row execute function public.archive_notify_new_follower();

-- Zonder deze publicatie kwamen meldingen pas na handmatig verversen binnen.
do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null;
end
$$;

commit;
