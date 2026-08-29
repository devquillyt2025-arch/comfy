import { NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

export async function GET(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("memories")
    .select("id, content, source, tags, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ memories: data });
}
