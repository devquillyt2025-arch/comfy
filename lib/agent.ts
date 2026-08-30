import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { anthropic, AGENT_MODEL } from "./anthropic";
import { supabase } from "./supabase";
import { retrieveMemories } from "./memory";
import { tools } from "@/tools/registry";

const MAX_ITERATIONS = 5;
const MAX_TOKENS = 1024;

const IDENTITY = `You are the user's personal AI agent: a single-user, always-available assistant.
You have persistent memory across conversations via the "remember" and "recall" tools.
When the user states a durable fact, preference, or decision worth keeping, call "remember".
When you need context you weren't given automatically, call "recall".
Be direct and concise.`;

function buildSystemPrompt(memoryContext: string): string {
  const memorySection =
    memoryContext.length > 0
      ? `Relevant memories retrieved for this message:\n${memoryContext}`
      : "No relevant memories were found for this message.";

  return `${IDENTITY}\n\n${memorySection}`;
}

async function logToolCall(tool_name: string, input: unknown, output: unknown) {
  const { error } = await supabase.from("tool_calls_log").insert({ tool_name, input, output });
  if (error) console.error("logToolCall failed:", error.message);
}

async function ensureConversation(conversationId: string | undefined, firstMessage: string): Promise<string> {
  if (conversationId) return conversationId;

  const title = firstMessage.length > 60 ? `${firstMessage.slice(0, 57)}...` : firstMessage;
  const { data, error } = await supabase
    .from("agent_conversations")
    .insert({ title })
    .select("id")
    .single();

  if (error) throw new Error(`Failed to create conversation: ${error.message}`);
  return data.id as string;
}

async function saveMessage(
  conversationId: string,
  role: "user" | "assistant" | "error",
  content: string,
  usage?: { inputTokens: number; outputTokens: number }
) {
  const { error } = await supabase.from("agent_messages").insert({
    conversation_id: conversationId,
    role,
    content,
    input_tokens: usage?.inputTokens ?? null,
    output_tokens: usage?.outputTokens ?? null,
  });
  if (error) console.error("saveMessage failed:", error.message);

  await supabase
    .from("agent_conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId);
}

const anthropicTools: Anthropic.Tool[] = tools.map((t) => ({
  name: t.name,
  description: t.description,
  input_schema: t.input_schema as Anthropic.Tool.InputSchema,
}));

export interface AgentResult {
  conversationId: string;
  response: string;
  usage: { inputTokens: number; outputTokens: number };
}

export async function runAgentLoop(userMessage: string, conversationId?: string): Promise<AgentResult> {
  const convoId = await ensureConversation(conversationId, userMessage);
  await saveMessage(convoId, "user", userMessage);

  let memories: Awaited<ReturnType<typeof retrieveMemories>> = [];
  try {
    memories = await retrieveMemories(userMessage, 6);
  } catch (err) {
    console.error("retrieveMemories failed, continuing without memory context:", err);
  }
  const memoryContext = memories.map((m) => `- ${m.content}`).join("\n");
  const system = buildSystemPrompt(memoryContext);

  const messages: Anthropic.MessageParam[] = [{ role: "user", content: userMessage }];

  let finalText = "I reached the maximum number of tool-use steps without a final answer.";
  let totalInputTokens = 0;
  let totalOutputTokens = 0;

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    const response = await anthropic.messages.create({
      model: AGENT_MODEL,
      max_tokens: MAX_TOKENS,
      system,
      messages,
      tools: anthropicTools,
    });

    totalInputTokens += response.usage.input_tokens;
    totalOutputTokens += response.usage.output_tokens;

    messages.push({ role: "assistant", content: response.content });

    const toolUseBlocks = response.content.filter(
      (block): block is Anthropic.ToolUseBlock => block.type === "tool_use"
    );

    if (toolUseBlocks.length === 0) {
      finalText = response.content
        .filter((block): block is Anthropic.TextBlock => block.type === "text")
        .map((block) => block.text)
        .join("\n");
      break;
    }

    const toolResults: Anthropic.ToolResultBlockParam[] = [];
    for (const block of toolUseBlocks) {
      const tool = tools.find((t) => t.name === block.name);
      let output: unknown;
      try {
        output = tool
          ? await tool.execute(block.input as Record<string, unknown>)
          : { error: `Unknown tool: ${block.name}` };
      } catch (err) {
        output = { error: err instanceof Error ? err.message : String(err) };
      }

      await logToolCall(block.name, block.input, output);

      toolResults.push({
        type: "tool_result",
        tool_use_id: block.id,
        content: JSON.stringify(output),
      });
    }

    messages.push({ role: "user", content: toolResults });
  }

  const usage = { inputTokens: totalInputTokens, outputTokens: totalOutputTokens };
  await saveMessage(convoId, "assistant", finalText, usage);

  return { conversationId: convoId, response: finalText, usage };
}
