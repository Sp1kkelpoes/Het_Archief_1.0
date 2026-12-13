-- Het Archief 2.7: chat replies
-- Run once in Supabase SQL Editor.
alter table public.messages
  add column if not exists reply_to_message_id bigint
  references public.messages(id) on delete set null;

create index if not exists messages_reply_to_message_id_idx
  on public.messages(reply_to_message_id);

-- The base schema already permits users to delete only their own messages.
-- Recreate the policy safely in case the project was upgraded from an older schema.
drop policy if exists "Users delete own messages" on public.messages;
create policy "Users delete own messages"
  on public.messages for delete to authenticated
  using (auth.uid() = user_id);
