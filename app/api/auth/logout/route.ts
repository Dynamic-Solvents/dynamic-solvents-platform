import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../../lib/supabase/server";
import { EXTERNAL_SELECTION_COOKIE } from "../../../../lib/external-access/server";
import { DRIVER_COOKIE } from "../../../../lib/operations/driver-input";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const client = await createSupabaseServerClient();
  await client.auth.signOut();
  const response = NextResponse.redirect(new URL("/login", request.url), 303);
  for (const name of [EXTERNAL_SELECTION_COOKIE, DRIVER_COOKIE])
    response.cookies.set(name, "", { path: "/api/driver", httpOnly: true, sameSite: "strict", maxAge: 0,
      secure: new URL(request.url).protocol === "https:" });
  return response;
}
