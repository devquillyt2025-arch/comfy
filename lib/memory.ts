import "server-only";
import { supabase } from "./supabase";
import { embed } from "./embeddings";

export type MemorySource = "user_stated" | "tool_output";

export interface MemoryRow {
  id: string;
  content: string;
  source: MemorySource;
  tags: string[];
  created_at: string;
  similarity: number;
}

export async function retrieveMemories(query: string, topK = 6): Promise<MemoryRow[]> {
  const queryEmbedding = await embed(query);

  const { data, error } = await supabase.rpc("match_memories", {
    query_embedding: queryEmbedding,
    match_count: topK,
  });

  if (error) throw new Error(`retrieveMemories failed: ${error.message}`);
  return (data ?? []) as MemoryRow[];
}

export async function writeMemory(
  content: string,
  source: MemorySource,
  tags: string[] = []
): Promise<void> {
  const embedding = await embed(content);

  const { error } = await supabase.from("memories").insert({ content, embedding, source, tags });
  if (error) throw new Error(`writeMemory failed: ${error.message}`);
}
