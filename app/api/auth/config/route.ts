import { NextResponse } from "next/server";
import { getSupabasePublicConfig } from "../../../../lib/supabase/env";

export async function GET() {
  try {
    return NextResponse.json(getSupabasePublicConfig(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "Authentication is temporarily unavailable." }, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
