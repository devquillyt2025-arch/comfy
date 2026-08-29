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

async function logConversation(role: "user" | "assistant" | "tool", content: unknown) {
  const { error } = await supabase.from("conversation_log").insert({ role, content });
  if (error) console.error("logConversation failed:", error.message);
}

async function logToolCall(tool_name: string, input: unknown, output: unknown) {
  const { error } = await supabase.from("tool_calls_log").insert({ tool_name, input, output });
  if (error) console.error("logToolCall failed:", error.message);
}

const anthropicTools: Anthropic.Tool[] = tools.map((t) => ({
  name: t.name,
  description: t.description,
  input_schema: t.input_schema as Anthropic.Tool.InputSchema,
}));

export async function runAgentLoop(userMessage: string): Promise<string> {
  await logConversation("user", { text: userMessage });

  const memories = await retrieveMemories(userMessage, 6);
  const memoryContext = memories.map((m) => `- ${m.content}`).join("\n");
  const system = buildSystemPrompt(memoryContext);

  const messages: Anthropic.MessageParam[] = [{ role: "user", content: userMessage }];

  let finalText = "I reached the maximum number of tool-use steps without a final answer.";

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    const response = await anthropic.messages.create({
      model: AGENT_MODEL,
      max_tokens: MAX_TOKENS,
      system,
      messages,
      tools: anthropicTools,
    });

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

  await logConversation("assistant", { text: finalText });

  return finalText;
}
