-- Phase 1: Personal Agent Core — memory schema

create extension if not exists vector;
create extension if not exists pgcrypto;

create table if not exists memories (
  id uuid primary key default gen_random_uuid(),
  content text not null,
  embedding vector(1536) not null,
  source text not null check (source in ('user_stated', 'tool_output')),
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists memories_embedding_idx
  on memories using hnsw (embedding vector_cosine_ops);

create table if not exists conversation_log (
  id uuid primary key default gen_random_uuid(),
  role text not null check (role in ('user', 'assistant', 'tool')),
  content jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists tool_calls_log (
  id uuid primary key default gen_random_uuid(),
  tool_name text not null,
  input jsonb,
  output jsonb,
  created_at timestamptz not null default now()
);

-- Cosine similarity search used by retrieveMemories(). Supabase's JS client
-- can't express `<=>` ordering directly, so this is called via .rpc().
create or replace function match_memories(query_embedding vector(1536), match_count int)
returns table (
  id uuid,
  content text,
  source text,
  tags text[],
  created_at timestamptz,
  similarity float
)
language sql stable
as $$
  select
    id,
    content,
    source,
    tags,
    created_at,
    1 - (embedding <=> query_embedding) as similarity
  from memories
  order by embedding <=> query_embedding
  limit match_count;
$$;
