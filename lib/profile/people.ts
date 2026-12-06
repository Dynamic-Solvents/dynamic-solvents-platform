export const peopleViews = ["invitations", "staff", "drivers", "clients", "companies", "partners"] as const;
export type PeopleView = typeof peopleViews[number];
export type PeopleRow = { id: string; name: string; email: string; role: string; company: string; companyId?: string; status: string; createdAt: string; href: string; deliveryStatus?: string; deliveryQueuedAt?: string; providerAcceptedAt?: string | null };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function peopleQuery(params: URLSearchParams) {
  const view = params.get("view") ?? "invitations";
  if (!peopleViews.includes(view as PeopleView)) throw new Error("Invalid directory view.");
  const q = (params.get("q") ?? "").trim();
  if (q.length > 100 || /[^\p{L}\p{N}\s@.+'_-]/u.test(q)) throw new Error("Use letters, numbers, spaces or email punctuation for search.");
  const companyId = params.get("company") || undefined;
  if (companyId && !uuid.test(companyId)) throw new Error("Invalid company.");
  let cursor: { at: string; id: string } | undefined;
  if (params.get("before")) {
    const [at, id] = params.get("before")!.split("|");
    if (!at || !/^\d{4}-\d\d-\d\dT[\d:.]+(?:Z|[+-]\d\d:\d\d)$/.test(at) || !Number.isFinite(Date.parse(at)) || !uuid.test(id ?? "")) throw new Error("Invalid page cursor.");
    cursor = { at, id };
  }
  return { view: view as PeopleView, q, companyId, cursor, review: view === "partners" && params.get("review") === "1" };
}
export function invitationStatus(status: string, expires: string | null, now: number) {
  return status === "pending" && expires && Date.parse(expires) <= now ? "expired" : status;
}
export function mergePeoplePages(pages: PeopleRow[][], size = 25) {
  const rows = pages.flat().sort((a,b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
  const items = rows.slice(0,size);
  const last = items.at(-1);
  return { items, next: rows.length > size && last ? `${last.createdAt}|${last.id}` : null };
}
export type PeopleInvitationDraft = { email: string; role: string; name: string; companyId: string; companyName: string };
export function peopleInvitationCommand(draft: PeopleInvitationDraft, requestId: string) {
  const email=draft.email.trim().toLowerCase();
  if(!uuid.test(requestId)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)throw new Error("Valid email and request identifier required.");
  if(draft.role==="client") {
    if(!uuid.test(draft.companyId))throw new Error("Choose the client company before sending.");
    return { endpoint:"/api/operations/client/invitations",headers:{"idempotency-key":requestId} as Record<string,string>,payload:{clientId:draft.companyId,email,role:"viewer"} };
  }
  if(draft.role==="driver") {
    const name=draft.name.trim().replace(/\s+/g," ");
    if(name.length<2||name.length>160)throw new Error("Driver full name required.");
    return {endpoint:"/api/operations/external-access",headers:{} as Record<string,string>,payload:{name,email,role:"driver",requestId}};
  }
  if(!["administrator","director","coordinator"].includes(draft.role))throw new Error("Unsupported workspace role.");
  return {endpoint:"/api/staff/invitations",headers:{} as Record<string,string>,payload:{email,role:draft.role,requestId}};
}
export type SavedPeopleInvitation = { id: string; draft: PeopleInvitationDraft; createdAt: number };
export function restorePeopleInvitation(raw: string, now: number): { intent: SavedPeopleInvitation; expired: boolean } {
  const value: unknown=JSON.parse(raw);
  if(!value||typeof value!=="object"||!("draft" in value)||!value.draft||typeof value.draft!=="object")throw new Error("Invalid saved invitation.");
  const record=value as Record<string,unknown>;const draft=record.draft as Record<string,unknown>;
  if(typeof record.id!=="string"||typeof record.createdAt!=="number"||!Number.isFinite(record.createdAt)||["email","name","role","companyId","companyName"].some(key=>typeof draft[key]!=="string"))throw new Error("Invalid saved invitation.");
  const intent=value as SavedPeopleInvitation;
  peopleInvitationCommand(intent.draft,intent.id);
  return {intent,expired:now-intent.createdAt>24*60*60*1000||intent.createdAt>now+60000};
}
