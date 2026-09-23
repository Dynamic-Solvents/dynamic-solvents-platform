import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../../lib/supabase/server";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const client = await createSupabaseServerClient();
  await client.auth.signOut();
  return NextResponse.redirect(new URL("/staff-login", request.url), 303);
}
