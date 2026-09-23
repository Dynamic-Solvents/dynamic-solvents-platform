import assert from "node:assert/strict";
import test from "node:test";
import { matchReportRow, parseAssignedUnitsPages, parseNavisText } from "../lib/phase4/report";

const complete = `Page 1 of 2\nReported at: 2026-09-22T07:00:00+02:00\nContainer | Terminal | Booking | Visit | Status | Last Free\nABCD1234567 | DCT | BK-1 | V-1 | ! HOLD | --no time\nPage 2 of 2\nEFGH1234567 | DCT | BK-2 | V-2 | AVAILABLE | 2026-09-24\nTotal containers: 2`;
test("strict report staging preserves markers and proves page/row completeness", () => {
  const report = parseNavisText(complete);
  assert.equal(report.complete, true);
  assert.equal(report.rows.length, 2);
  assert.equal(report.rows[0].status, "! HOLD");
  assert.equal(report.rows[0].lastFree, null);
  assert.equal(report.rows[1].lastFree, "2026-09-24");
  assert.equal(report.reportedAt, "2026-09-22T05:00:00.000Z");
  assert.equal(parseNavisText(complete.replace("Page 2 of 2", "")).complete, false);
  assert.equal(parseNavisText(complete.replace("EFGH1234567 | DCT | BK-2 | V-2 | AVAILABLE | 2026-09-24", "")).complete, false);
  assert.equal(parseNavisText(complete.replace("Total containers: 2", "Total containers: 3")).complete, false);
  assert.equal(parseNavisText(complete.replace("Page 2 of 2", "Page 1 of 2")).complete, false);
});
test("matching requires context beyond container and detects ambiguity", () => {
  const row = parseNavisText(complete).rows[0];
  const base = { id: "job-a", container: row.container, terminal: "DCT", booking: "BK-1", visit: "V-1", active: true };
  assert.equal(matchReportRow(row, [{ ...base, terminal: "other" }]).decision, "unmatched");
  assert.equal(matchReportRow(row, [base]).jobId, "job-a");
  assert.equal(matchReportRow(row, [base, { ...base, id: "job-b" }]).decision, "ambiguous");
});
test("supplied report layout preserves hold and uncertain date markers", () => {
  const heading = "TRANSNET Units assigned to trucking company\nReport Parameters: Vessel Visit ID: TEST1001 Pier 1\n(Vessel PIER1)\nContainer In Date Out Date Last Free Day ISO KIND CATEGORY OP POSITION SLOT STATUS HOLD ON UNIT?\n";
  const pages = [
    `${heading}ABCD1234567                 --no time 45G1 Empty IMPORT ONE V-TEST1001-1 Inbound !BLOCK RELEASE\nPage 1 of 3 TRANSNET/SOUTH 10/09/26 19:22`,
    `${heading}EFGH1234567 10/09/26 00:00  2026-Sep-13! 42G1 Empty IMPORT ONE Y-PIER1-1 Yard null\nReport Summary:\nTotal\n2\nPage 2 of 3 TRANSNET/SOUTH 10/09/26 19:22`,
    "Total\n",
  ];
  const parsed = parseAssignedUnitsPages(pages);
  assert.equal(parsed.complete, true);
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.rows[0].lastFree, "--no time");
  assert.equal(parsed.rows[0].hold, "!BLOCK RELEASE");
  assert.equal(parsed.rows[1].lastFree, "2026-Sep-13!");
  assert.equal(parsed.rows[1].hold, "null");
  assert.equal(parsed.reportedAt, null);
  assert.equal(parsed.warnings?.length, 2);
  assert.equal(parseAssignedUnitsPages(pages.slice(0, 2)).complete, false);
  assert.equal(parseAssignedUnitsPages([pages[0], pages[1].replace("Report Summary:", "ABCD1234567                 --no time 45G1 Empty IMPORT ONE V-TEST1001-1 Inbound !BLOCK RELEASE\nReport Summary:"), pages[2]]).complete, false);
});
