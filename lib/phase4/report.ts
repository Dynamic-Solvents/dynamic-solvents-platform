import { createHash } from "node:crypto";

export type ReportRow = { line: number; container: string; terminal: string; booking: string | null; visit: string | null; status: string; lastFree: string | null; raw: string; fingerprint: string; hold?: string | null; inDate?: string | null; outDate?: string | null; slot?: string | null };
export type ParsedReport = { parserVersion: "navis-text-v1" | "navis-assigned-v1"; reportedAt: string | null; reportedAtRaw?: string | null; expectedRows: number | null; pages: number[]; rows: ReportRow[]; issues: string[]; warnings?: string[]; complete: boolean };

const containerPattern = /^[A-Z]{4}\d{7}$/;
const marker = (value: string) => ["", "null", "--no time", "--"].includes(value.toLowerCase()) ? null : value;

/** Parses only the approved tabular text contract. Unknown layouts stay in review. */
export function parseNavisText(text: string): ParsedReport {
  if (text.length > 2_000_000) throw new Error("Report text exceeds the extraction limit.");
  const lines = text.replaceAll("\r\n", "\n").split("\n");
  const issues: string[] = [], rows: ReportRow[] = [], pages: number[] = [];
  let expectedRows: number | null = null, declaredPages: number | null = null, reportedAt: string | null = null, headerSeen = false;
  const fingerprints = new Set<string>();
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim(); if (!raw) continue;
    const page = /^Page\s+(\d+)\s+of\s+(\d+)$/i.exec(raw);
    if (page) { pages.push(Number(page[1])); if (declaredPages !== null && declaredPages !== Number(page[2])) issues.push("Page totals disagree."); declaredPages = Number(page[2]); continue; }
    const count = /^Total\s+(?:containers|rows)\s*:\s*(\d+)$/i.exec(raw);
    if (count) { if (expectedRows !== null && expectedRows !== Number(count[1])) issues.push("Row totals disagree."); expectedRows = Number(count[1]); continue; }
    const timestamp = /^Reported\s+at\s*:\s*(.+)$/i.exec(raw);
    if (timestamp) { const parsed = Date.parse(timestamp[1]); if (Number.isFinite(parsed) && /(?:Z|[+-]\d\d:\d\d)$/.test(timestamp[1])) reportedAt = new Date(parsed).toISOString(); else issues.push("Report time lacks an explicit offset."); continue; }
    if (/^Container\s*\|\s*Terminal\s*\|\s*Booking\s*\|\s*Visit\s*\|\s*Status\s*\|\s*Last Free$/i.test(raw)) { headerSeen = true; continue; }
    if (!headerSeen || !/^[A-Z]{4}\d{7}\s*\|/.test(raw)) continue;
    const parts = raw.split("|").map((part) => part.trim());
    if (parts.length !== 6 || !containerPattern.test(parts[0]) || !parts[1] || !parts[4]) { issues.push(`Malformed row at line ${i + 1}.`); continue; }
    const fingerprint = createHash("sha256").update(parts.join("\u001f")).digest("hex");
    if (fingerprints.has(fingerprint)) issues.push(`Duplicate row at line ${i + 1}.`);
    fingerprints.add(fingerprint);
    rows.push({ line: i + 1, container: parts[0], terminal: parts[1], booking: marker(parts[2]), visit: marker(parts[3]), status: parts[4], lastFree: marker(parts[5]), raw, fingerprint });
  }
  if (!headerSeen) issues.push("Supported table header was not found.");
  if (expectedRows === null) issues.push("Report row total is missing.");
  else if (expectedRows !== rows.length) issues.push(`Expected ${expectedRows} rows; extracted ${rows.length}.`);
  if (declaredPages === null) issues.push("Page total is missing.");
  else if (pages.length !== declaredPages || pages.some((value, index) => value !== index + 1)) issues.push("Report pages are missing or out of order.");
  if (!reportedAt) issues.push("A valid report timestamp is required.");
  return { parserVersion: "navis-text-v1", reportedAt, expectedRows, pages, rows, issues, complete: issues.length === 0 };
}

/** Page-aware parser for the supplied 'Units assigned to trucking company' PDF layout. */
export function parseAssignedUnitsPages(pageTexts: readonly string[]): ParsedReport {
  if (!pageTexts.length || pageTexts.length > 100 || pageTexts.some((page) => page.length > 500_000)) throw new Error("Report pages exceed the extraction limit.");
  const issues: string[] = [], warnings: string[] = [], rows: ReportRow[] = [], footers: number[] = [];
  if (!/Units assigned to trucking company/i.test(pageTexts[0])) issues.push("Unsupported report title.");
  let declaredPages: number | null = null, expectedRows: number | null = null, visit: string | null = null, terminal: string | null = null, reportedAtRaw: string | null = null;
  const fingerprints = new Set<string>(); let lineNumber = 0;
  for (let pageIndex = 0; pageIndex < pageTexts.length; pageIndex++) {
    const lines = pageTexts[pageIndex].replaceAll("\r\n", "\n").split("\n");
    for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
      lineNumber++; const raw = lines[lineIndex].trim(); if (!raw) continue;
      const visitMatch = /Vessel Visit ID:\s*(\S+)/i.exec(raw);
      if (visitMatch) { if (visit && visit !== visitMatch[1]) issues.push("Vessel visit changes between pages."); visit = visitMatch[1]; }
      const terminalMatch = /\(Vessel\s+(\S+)\)/i.exec(raw);
      if (terminalMatch) { if (terminal && terminal !== terminalMatch[1]) issues.push("Terminal changes between pages."); terminal = terminalMatch[1]; }
      const footer = /Page\s+(\d+)\s+of\s+(\d+)/i.exec(raw);
      if (footer) {
        footers.push(Number(footer[1]));
        if (declaredPages !== null && declaredPages !== Number(footer[2])) issues.push("Page totals disagree.");
        declaredPages = Number(footer[2]);
        const rawTime = /(\d{2}\/\d{2}\/\d{2}\s+\d{2}:\d{2})\s*$/.exec(raw);
        if (rawTime) { if (reportedAtRaw && reportedAtRaw !== rawTime[1]) issues.push("Report timestamps disagree."); reportedAtRaw = rawTime[1]; }
      }
      if (/^Report Summary:/i.test(raw)) {
        const next = lines.slice(lineIndex + 1, lineIndex + 5).map((value) => value.trim()).filter(Boolean);
        const count = next.find((value) => /^\d+$/.test(value));
        if (count) expectedRows = Number(count);
      }
      const match = /^([A-Z]{4}\d{7})\s+(.*?)\s+(--no time|\d{4}-[A-Za-z]{3}-\d{2}!?)\s+(\d{2}[A-Z]\d)\s+(Empty|Full)\s+(IMPORT|EXPORT)\s+(\S+)\s+(\S+)\s+(Inbound|Yard|Departed)\s+(.*)$/i.exec(raw);
      if (!match) { if (/^[A-Z]{4}\d{7}\b/.test(raw)) issues.push(`Unparsed container row on page ${pageIndex + 1}.`); continue; }
      const [, container, movementDates, lastFree, , , , , slot, status, hold] = match;
      const dates = movementDates.match(/\d{2}\/\d{2}\/\d{2}\s+\d{2}:\d{2}/g) ?? [];
      if (movementDates.trim() && movementDates.replace(/\d{2}\/\d{2}\/\d{2}\s+\d{2}:\d{2}/g, "").trim()) issues.push(`Unparsed movement date on page ${pageIndex + 1}.`);
      const fingerprint = createHash("sha256").update([container, visit, terminal, raw].join("\u001f")).digest("hex");
      if (fingerprints.has(fingerprint)) issues.push(`Duplicate row on page ${pageIndex + 1}.`);
      fingerprints.add(fingerprint);
      rows.push({ line: lineNumber, container, terminal: terminal ?? "", booking: null, visit, status, lastFree, hold: hold.trim() || null,
        inDate: dates[0] ?? null, outDate: dates[1] ?? null, slot, raw, fingerprint });
    }
  }
  if (!visit || !terminal) issues.push("Vessel visit or terminal is missing.");
  if (declaredPages === null || declaredPages !== pageTexts.length) issues.push("Physical page count does not match the report footer.");
  if (footers.some((value, index) => value !== index + 1)) issues.push("Page footer sequence is broken.");
  if (footers.length !== pageTexts.length) {
    const unfooted = pageTexts.slice(footers.length).every((page) => !/^[ \t]*[A-Z]{4}\d{7}\b/m.test(page));
    if (unfooted && footers.length === pageTexts.length - 1) warnings.push("Last page has no footer or container rows.");
    else issues.push("A page with container rows lacks a footer.");
  }
  if (expectedRows === null) issues.push("Report summary total is missing.");
  else if (expectedRows !== rows.length) issues.push(`Expected ${expectedRows} rows; extracted ${rows.length}.`);
  if (!reportedAtRaw) warnings.push("Report generation time is missing.");
  else warnings.push("Report generation time has no explicit timezone; no absolute event time is inferred.");
  return { parserVersion: "navis-assigned-v1", reportedAt: null, reportedAtRaw, expectedRows, pages: pageTexts.map((_, i) => i + 1), rows, issues, warnings, complete: issues.length === 0 };
}

export type MatchCandidate = { id: string; container: string; terminal: string; booking: string | null; visit: string | null; active: boolean };
export function matchReportRow(row: ReportRow, candidates: readonly MatchCandidate[]): { decision: "matched" | "unmatched" | "ambiguous"; jobId?: string } {
  const matches = candidates.filter((candidate) => candidate.active && candidate.container === row.container && candidate.terminal === row.terminal
    && ((row.visit && candidate.visit === row.visit) || (row.booking && candidate.booking === row.booking)));
  if (matches.length === 1) return { decision: "matched", jobId: matches[0].id };
  return { decision: matches.length ? "ambiguous" : "unmatched" };
}
