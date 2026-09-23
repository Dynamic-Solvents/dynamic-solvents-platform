import { NextResponse } from "next/server";
import { careersAdmin, privateResponseHeaders, requireCareerAdmin, sameOrigin } from "../../../../lib/careers/server";
import { applicationStages, identifier, record } from "../../../../lib/careers/validation";

export async function GET() {
  const actor = await requireCareerAdmin();
  const headers = privateResponseHeaders();
  if (!actor) return NextResponse.json({ error: "Administrator access is required." }, { status: 403, headers });
  const admin = careersAdmin();
  const [vacancies, applications] = await Promise.all([
    admin.from("career_vacancies").select("id,title,location,employment_type,description,requirements,closing_date,status,version,updated_at").order("updated_at", { ascending: false }).limit(100),
    admin.from("career_applications").select("id,vacancy_id,name,email,phone,cover_note,scan_status,stage,submitted_at").order("submitted_at", { ascending: false }).limit(200),
  ]);
  if (vacancies.error || applications.error) return NextResponse.json({ error: "Careers data is unavailable." }, { status: 503, headers });
  return NextResponse.json({ vacancies: vacancies.data, applications: applications.data }, { headers });
}

export async function PATCH(request: Request) {
  const headers = privateResponseHeaders();
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403, headers });
  const actor = await requireCareerAdmin();
  if (!actor) return NextResponse.json({ error: "Administrator access is required." }, { status: 403, headers });
  try {
    const value = record(await request.json());
    const id = identifier(value.id);
    if (!applicationStages.includes(value.stage as typeof applicationStages[number])) throw new Error("Invalid stage.");
    const { error } = await careersAdmin().rpc("update_career_application_stage", { p_actor: actor.userId, p_id: id, p_stage: value.stage });
    if (error) throw error;
    return NextResponse.json({ ok: true }, { headers });
  } catch { return NextResponse.json({ error: "The stage could not be saved." }, { status: 409, headers }); }
}
