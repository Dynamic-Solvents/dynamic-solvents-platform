import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../../lib/supabase/admin";
import { createSupabaseServerClient } from "../../../../../lib/supabase/server";
import { EXTERNAL_SELECTION_COOKIE } from "../../../../../lib/external-access/server";
import { validAccessId } from "../../../../../lib/external-access/input";
import { readLimitedJson } from "../../../../../lib/enquiries/read-limited-json";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const body = await readLimitedJson(request, 1024);
  if (!body.ok) return NextResponse.json({ error: "Invalid assignment." }, { status: body.reason === "too_large" ? 413 : 400 });
  const accessId = body.value && typeof body.value === "object" && !Array.isArray(body.value) && "accessId" in body.value
    ? body.value.accessId : null;
  if (!validAccessId(accessId)) return NextResponse.json({ error: "Invalid assignment." }, { status: 400 });
  const session = await createSupabaseServerClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const result = await createSupabaseAdminClient().rpc("read_external_task", { p_user: user.id, p_access: accessId });
  if (result.error) return NextResponse.json({ error: "Assignment unavailable." }, { status: 403 });
  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  response.cookies.set(EXTERNAL_SELECTION_COOKIE, accessId, {
    httpOnly: true, secure: new URL(request.url).protocol === "https:", sameSite: "strict", path: "/api/driver",
    expires: new Date(result.data.expiresAt),
  });
  return response;
}
