"""Emit page text as JSON for the trusted report worker; never log source text."""
import json
import sys
import pdfplumber

if len(sys.argv) != 2:
    raise SystemExit("Usage: extract-report-pages.py <private PDF path>")
with pdfplumber.open(sys.argv[1]) as report:
    if not 1 <= len(report.pages) <= 100:
        raise SystemExit("PDF page count is outside supported bounds")
    print(json.dumps([page.extract_text(layout=True) or "" for page in report.pages]))
