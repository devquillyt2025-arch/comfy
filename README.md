# Agent Core — Phase 1 ("The Brain")

Foundational layer of a personal AI agent: the orchestration loop and persistent
memory. No integrations yet — that's the point. Everything else plugs into the
tool registry in [tools/registry.ts](tools/registry.ts).

## Stack

Next.js (App Router) + TypeScript, Supabase (Postgres + pgvector), Anthropic
Claude (`claude-sonnet-5`) with native tool use, OpenAI `text-embedding-3-small`
for embeddings. Deploys on Vercel.

## Setup

1. **Supabase project** — create one, then run the migration in
   [supabase/migrations/0001_init.sql](supabase/migrations/0001_init.sql) via
   the SQL editor or `supabase db push`. It enables `pgvector`, creates
   `memories`, `conversation_log`, `tool_calls_log`, and the `match_memories`
   RPC used for cosine similarity search.

2. **Environment variables** — copy `.env.local.example` to `.env.local` and
   fill in:

   | Variable | Purpose |
   |---|---|
   | `ANTHROPIC_API_KEY` | Claude API access |
   | `SUPABASE_URL` | Supabase project URL |
   | `SUPABASE_SERVICE_ROLE_KEY` | Server-side Supabase access (never exposed to the client) |
   | `AGENT_API_KEY` | Bearer token gating `/api/agent/*` — this is internet-facing |
   | `OPENAI_API_KEY` | Embeddings (`text-embedding-3-small`) |

3. **Run it**

   ```bash
   npm install
   npm run dev
   ```

   Open [http://localhost:3000/agent](http://localhost:3000/agent), paste your
   `AGENT_API_KEY` into the field top-right, and send a message.

## How it fits together

- `lib/agent.ts` — `runAgentLoop(userMessage)`, the orchestrator. Retrieves
  memory → calls Claude with the tool registry → executes any `tool_use`
  blocks, logs them, feeds results back → loops (capped at 5 iterations) →
  logs the exchange and returns the final text.
- `lib/memory.ts` — `retrieveMemories` (automatic, per-turn) and `writeMemory`
  (used by the `remember` tool).
- `tools/registry.ts` — array of `{ name, description, input_schema, execute }`.
  Adding a new tool (e.g. `check_whatsapp_unread`) is one new entry here; the
  loop itself never changes.
- `app/api/agent/chat/route.ts` — `POST { message }`, bearer-token gated.
- `app/api/agent/memories/route.ts` — `GET`, debug listing, same gate.
- `app/agent/page.tsx` — plain chat harness hitting the above.

## Deploy

Push to Vercel, set the same environment variables there, and point the
Supabase migration at your production project before first use.
