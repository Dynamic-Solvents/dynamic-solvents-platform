// Read-only local report check. Outputs counts and issue categories, never report rows.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parseAssignedUnitsPages } from "../lib/phase4/report.ts";

const source = process.argv[2], python = process.env.PDF_PYTHON_PATH;
if (!source || !python) throw new Error("Usage: PDF_PYTHON_PATH=<python with pdfplumber> npm run check:source-report -- <private PDF path>");
const script = join(dirname(fileURLToPath(import.meta.url)), "extract-report-pages.py");
const pages = JSON.parse(execFileSync(python, [script, source], { encoding: "utf8", timeout: 60_000, maxBuffer: 3_000_000, windowsHide: true }));
const report = parseAssignedUnitsPages(pages);
console.log(JSON.stringify({ physicalPages: pages.length, rows: report.rows.length, expectedRows: report.expectedRows, complete: report.complete, issues: report.issues, warnings: report.warnings }));
if (!report.complete) process.exitCode = 1;
