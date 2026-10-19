import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../../lib/supabase/server";
import { EXTERNAL_SELECTION_COOKIE } from "../../../../lib/external-access/server";
import { DRIVER_COOKIE } from "../../../../lib/operations/driver-input";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const client = await createSupabaseServerClient();
  const { error } = await client.auth.signOut();
  if(error)return NextResponse.json({error:"Sign-out could not be confirmed. Reconnect and retry."},{status:503,headers:{"Cache-Control":"private, no-store"}});
  const response = request.headers.get("accept")?.includes("application/json") ? NextResponse.json({ok:true},{headers:{"Cache-Control":"private, no-store"}}) : NextResponse.redirect(new URL("/login", request.url), 303);
  for (const name of [EXTERNAL_SELECTION_COOKIE, DRIVER_COOKIE])
    response.cookies.set(name, "", { path: "/api/driver", httpOnly: true, sameSite: "strict", maxAge: 0,
      secure: new URL(request.url).protocol === "https:" });
  return response;
}
