import { NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { runAgentLoop } from "@/lib/agent";

export async function POST(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const message = body?.message;
  const conversationId = typeof body?.conversationId === "string" ? body.conversationId : undefined;

  if (typeof message !== "string" || message.trim().length === 0) {
    return NextResponse.json({ error: "Body must include a non-empty 'message' string." }, { status: 400 });
  }

  try {
    const result = await runAgentLoop(message, conversationId);
    return NextResponse.json(result);
  } catch (err) {
    console.error("Agent loop failed:", err);
    return NextResponse.json({ error: "Agent loop failed." }, { status: 500 });
  }
}
