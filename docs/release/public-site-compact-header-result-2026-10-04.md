# Compact public header — 4 October 2026

Remove the header Quote button whenever the existing menu is collapsed (`max-width:1099px` or `max-height:500px`). Keep the genuine logo on the left and the three-line menu on the right. Quote remains inside the menu; full desktop and hero actions are retained.

The application change is two shared CSS rules. Eleven browser checks cover phone/tablet/landscape and both breakpoint boundaries, focus, Escape, quote access and overflow. UI 44/44 and rendered tests with a fresh build 9/9 pass. Matching mobile source/render comparison plus desktop and landscape captures were inspected; root design QA remains passed.

Baseline is public Sites version 18, source `652bb5ad6b5add505beb705a850300757ff4b80e`. Retain public access, runtime values, all previous loader/Team/legal refinements and unrelated working changes. No database, API, dependencies or notification changes. Native publication and live-check receipts are recorded in `qa-public-site-compact-header-2026-10-04/` after release.
