import { NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

const DAYS = 7;

export async function GET(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("agent_messages")
    .select("created_at, input_tokens, output_tokens")
    .not("input_tokens", "is", null);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  const byDay = new Map<string, { inputTokens: number; outputTokens: number }>();

  for (const row of data) {
    const inTok = row.input_tokens ?? 0;
    const outTok = row.output_tokens ?? 0;
    totalInputTokens += inTok;
    totalOutputTokens += outTok;

    const day = row.created_at.slice(0, 10);
    const bucket = byDay.get(day) ?? { inputTokens: 0, outputTokens: 0 };
    bucket.inputTokens += inTok;
    bucket.outputTokens += outTok;
    byDay.set(day, bucket);
  }

  const daily: { date: string; inputTokens: number; outputTokens: number }[] = [];
  for (let i = DAYS - 1; i >= 0; i--) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    const bucket = byDay.get(key) ?? { inputTokens: 0, outputTokens: 0 };
    daily.push({ date: key, ...bucket });
  }

  return NextResponse.json({ totalInputTokens, totalOutputTokens, daily });
}
