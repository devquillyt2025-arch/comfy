-- 0002_chat_history.sql collided with pre-existing `conversations` / `messages`
-- tables from an unrelated app in this Supabase project. Renaming to app-scoped
-- names so this app never reads or writes that data.

drop index if exists messages_conversation_id_idx;

create table if not exists agent_conversations (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'New chat',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists agent_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references agent_conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'error')),
  content text not null,
  input_tokens int,
  output_tokens int,
  created_at timestamptz not null default now()
);

create index if not exists agent_messages_conversation_id_idx on agent_messages(conversation_id);
