export const vacancyStatuses = ["draft", "published", "closed", "archived"] as const;
export const applicationStages = ["received", "reviewing", "shortlisted", "declined", "hired"] as const;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid request.");
  return value as Record<string, unknown>;
}
export function identifier(value: unknown): string {
  if (typeof value !== "string" || !uuid.test(value)) throw new Error("Invalid identifier.");
  return value;
}
function text(value: unknown, min: number, max: number): string {
  if (typeof value !== "string" || value.trim().length < min || value.trim().length > max) throw new Error("Check the required fields.");
  return value.trim();
}
export function parseVacancy(value: unknown) {
  const v = record(value);
  const closingDate = v.closingDate === null || v.closingDate === "" || v.closingDate === undefined ? null : text(v.closingDate, 10, 10);
  if (closingDate && (!/^\d{4}-\d{2}-\d{2}$/.test(closingDate) || Number.isNaN(Date.parse(`${closingDate}T00:00:00Z`)))) throw new Error("Enter a valid closing date.");
  return { title: text(v.title, 3, 160), location: text(v.location, 2, 160), employmentType: text(v.employmentType, 2, 80), description: text(v.description, 20, 10000), requirements: text(v.requirements, 5, 6000), closingDate };
}
export function parseApplicant(value: unknown) {
  const v = record(value);
  const email = text(v.email, 3, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
  if (v.consent !== true) throw new Error("Please accept the privacy notice.");
  return { name: text(v.name, 2, 120), email, phone: text(v.phone, 5, 40), coverNote: v.coverNote ? text(v.coverNote, 1, 4000) : null };
}
export function parseCv(file: File) {
  if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024 || file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf")) throw new Error("Upload a PDF CV under 5 MB.");
  return file.arrayBuffer().then((buffer) => {
    const bytes = new Uint8Array(buffer);
    if (String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-") throw new Error("The CV is not a valid PDF.");
    return bytes;
  });
}
