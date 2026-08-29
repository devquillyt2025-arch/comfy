import "server-only";
import { retrieveMemories, writeMemory } from "@/lib/memory";

export interface ToolDefinition {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
  execute: (input: Record<string, unknown>) => Promise<unknown>;
}

// Adding a new tool (e.g. check_whatsapp_unread) means appending one object
// here — the agent loop discovers it automatically and needs no changes.
export const tools: ToolDefinition[] = [
  {
    name: "remember",
    description:
      "Store a fact, preference, or piece of information worth recalling in future conversations.",
    input_schema: {
      type: "object",
      properties: {
        content: {
          type: "string",
          description: "The fact to remember, written as a standalone statement.",
        },
        tags: {
          type: "array",
          items: { type: "string" },
          description: "Optional short tags to categorize this memory.",
        },
      },
      required: ["content"],
    },
    execute: async (input) => {
      const content = input.content as string;
      const tags = (input.tags as string[] | undefined) ?? [];
      await writeMemory(content, "user_stated", tags);
      return { status: "stored", content };
    },
  },
  {
    name: "recall",
    description:
      "Search stored memories for information relevant to a specific question, distinct from the memory already provided automatically.",
    input_schema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "What to search memory for.",
        },
      },
      required: ["query"],
    },
    execute: async (input) => {
      const query = input.query as string;
      const results = await retrieveMemories(query, 6);
      return results.map((r) => ({
        content: r.content,
        tags: r.tags,
        similarity: r.similarity,
      }));
    },
  },
];
