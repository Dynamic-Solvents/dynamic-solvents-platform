import { NextResponse } from "next/server";
import { careersAdmin, privateResponseHeaders, requireCareerAdmin, sameOrigin } from "../../../../lib/careers/server";
import { identifier, parseVacancy, record } from "../../../../lib/careers/validation";

export async function GET() {
  try {
    const { data, error } = await careersAdmin().from("published_career_vacancies").select("id,title,location,employment_type,description,requirements,closing_date,published_at").order("published_at", { ascending: false });
    if (error) throw error;
    return NextResponse.json({ vacancies: data ?? [] }, { headers: { "cache-control": "public, max-age=0, must-revalidate" } });
  } catch { return NextResponse.json({ error: "Vacancies are unavailable." }, { status: 503 }); }
}

export async function POST(request: Request) {
  if (!sameOrigin(request) || Number(request.headers.get("content-length") ?? 0) > 32_768) return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const actor = await requireCareerAdmin();
  if (!actor) return NextResponse.json({ error: "Administrator access is required." }, { status: 403, headers: privateResponseHeaders() });
  try {
    const raw = record(await request.json());
    const action = raw.action;
    if (!["create", "edit", "publish", "close", "archive"].includes(String(action))) throw new Error("Invalid action.");
    const payload = action === "create" || action === "edit" ? parseVacancy(raw.payload) : {};
    const { data, error } = await careersAdmin().rpc("command_career_vacancy", {
      p_actor: actor.userId, p_id: action === "create" ? null : identifier(raw.id),
      p_version: action === "create" ? null : Number(raw.version), p_action: action, p_payload: payload,
    });
    if (error) throw error;
    return NextResponse.json({ id: data }, { headers: privateResponseHeaders() });
  } catch { return NextResponse.json({ error: "The vacancy could not be saved. Reload and check its current state." }, { status: 409, headers: privateResponseHeaders() }); }
}
