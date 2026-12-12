import { reserveCareerAttempt, verifySubmission } from "../../../../lib/public-form-guard";
import { createHash, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { careersAdmin, privateResponseHeaders, sameOrigin } from "../../../../lib/careers/server";
import { identifier, parseApplicant, parseCv } from "../../../../lib/careers/validation";

export async function POST(request: Request) {
  const headers = privateResponseHeaders();
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403, headers });
  if (Number(request.headers.get("content-length") ?? 0) > 5_600_000) return NextResponse.json({ error: "The application is too large." }, { status: 413, headers });
  let path: string | undefined;
  try {
    const reader = request.body?.getReader();
    if (!reader) return NextResponse.json({ error: "Application data is missing." }, { status: 400, headers });
    const chunks: Uint8Array[] = []; let length = 0;
    while (true) {
      const { value, done } = await reader.read(); if (done) break;
      length += value.byteLength;
      if (length > 5_600_000) { await reader.cancel(); return NextResponse.json({ error: "The application is too large." }, { status: 413, headers }); }
      chunks.push(value);
    }
    const body = new Uint8Array(length); let offset = 0;
    for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
    const form = await new Request(request.url, { method: "POST", headers: { "content-type": request.headers.get("content-type") ?? "" }, body }).formData();
    const ipHash = await verifySubmission(request, form.get("cf-turnstile-response"), "careers");
    if (!ipHash) return NextResponse.json({ error: "Please complete verification and try again." }, { status: 403, headers });
    const vacancyId = identifier(form.get("vacancyId"));
    const applicant = parseApplicant({ name: form.get("name"), email: form.get("email"), phone: form.get("phone"), coverNote: form.get("coverNote"), consent: form.get("consent") === "on" });
    const bytes = await parseCv(form.get("cv") as File);
    const reservation = await reserveCareerAttempt(ipHash);
    if (reservation !== 204) return NextResponse.json({
      error: reservation === 429 ? "Too many applications. Please wait before trying again." : "Applications are temporarily unavailable.",
    }, { status: reservation, headers });
    const admin = careersAdmin();
    const { data: vacancy, error: vacancyError } = await admin.from("published_career_vacancies").select("id").eq("id", vacancyId).maybeSingle();
    if (vacancyError || !vacancy) return NextResponse.json({ error: "This vacancy is closed." }, { status: 409, headers });
    path = `${vacancyId}/${randomUUID()}.pdf`;
    const sha = createHash("sha256").update(bytes).digest("hex");
    const upload = await admin.storage.from("career-cvs").upload(path, bytes, { contentType: "application/pdf", upsert: false });
    if (upload.error) throw upload.error;
    const { data, error } = await admin.rpc("submit_career_application", {
      p_vacancy: vacancyId, p_name: applicant.name, p_email: applicant.email, p_phone: applicant.phone,
      p_cover_note: applicant.coverNote, p_path: path, p_sha: sha,
    });
    if (error) {
      await admin.storage.from("career-cvs").remove([path]); path = undefined;
      return NextResponse.json({ error: "This vacancy is closed or the application could not be accepted." }, { status: 409, headers });
    }
    return NextResponse.json({ ok: true, applicationId: data }, { status: 201, headers });
  } catch (error) {
    if (path) await careersAdmin().storage.from("career-cvs").remove([path]);
    return NextResponse.json({ error: error instanceof Error && /CV|PDF|privacy|required|email|fields/i.test(error.message) ? error.message : "The application could not be submitted." }, { status: 400, headers });
  }
}
