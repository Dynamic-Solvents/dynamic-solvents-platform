from __future__ import annotations

from html import escape
from pathlib import Path
import re


DESIGN_DIR = Path(__file__).resolve().parent.parent
PACK_DIR = Path(__file__).resolve().parent
VERSION_RE = re.compile(r"-(?:draft-)?v(\d+)$", re.IGNORECASE)


def versioned_key(path: Path) -> tuple[str, int]:
    match = VERSION_RE.search(path.stem)
    if not match:
        return path.stem, 0
    return path.stem[: match.start()], int(match.group(1))


def area_for(name: str) -> str:
    lower = name.lower()
    if lower.startswith("auth-") or "security" in lower or "settings" in lower or "profile" in lower:
        return "Identity and settings"
    if "source" in lower:
        return "Sources"
    if "enquir" in lower or "triage" in lower:
        return "Enquiries"
    if "fleet" in lower or "vehicle" in lower:
        return "Fleet"
    if "notification" in lower or "duty" in lower or "alert" in lower:
        return "Notifications"
    if "director" in lower:
        return "Director"
    if "external" in lower or "subcontractor" in lower or "assignment" in lower or "driver" in lower:
        return "Drivers and subcontractors"
    if "career" in lower or "vacancy" in lower or "applicant" in lower:
        return "Careers administration"
    if "client" in lower or "request" in lower or "milestone" in lower or "shared-document" in lower:
        return "Client workspace"
    if "lifecycle" in lower or "job-detail" in lower or "movement" in lower or "stop" in lower or "report" in lower or "dispatch" in lower:
        return "Job lifecycle"
    if "queue" in lower or "operational-tools" in lower:
        return "Operations queue and tools"
    return "Navigation and shared shell"


def title_for(name: str) -> str:
    title = re.sub(r"\.(png|jpe?g)$", "", name, flags=re.IGNORECASE)
    title = re.sub(r"-draft-v\d+$|-v\d+$", "", title, flags=re.IGNORECASE)
    title = title.replace("workspace-", "").replace("auth-", "Authentication ")
    title = re.sub(r"[-_]+", " ", title).strip()
    return title[:1].upper() + title[1:]


def collect_images() -> list[dict[str, object]]:
    drafts = sorted((DESIGN_DIR / "concepts").glob("*.png"))
    max_versions: dict[str, int] = {}
    for image in drafts:
        key, version = versioned_key(image)
        max_versions[key] = max(max_versions.get(key, 0), version)

    rows: list[dict[str, object]] = []
    for folder, status in (("approved", "Approved reference"), ("concepts", "Draft")):
        for image in sorted((DESIGN_DIR / folder).glob("*.png")):
            key, version = versioned_key(image)
            rows.append(
                {
                    "area": area_for(image.name),
                    "current": status != "Draft" or version == max_versions[key],
                    "file": f"../{folder}/{image.name}",
                    "name": image.name,
                    "status": status,
                    "title": title_for(image.name),
                    "version": version,
                }
            )
    return rows


def render_card(row: dict[str, object]) -> str:
    area = escape(str(row["area"]))
    file = escape(str(row["file"]), quote=True)
    name = escape(str(row["name"]))
    status = escape(str(row["status"]))
    title = escape(str(row["title"]))
    current = "latest" if row["current"] else "older"
    return f'''<article class="card" data-area="{area}" data-current="{current}" data-status="{status}">
  <a class="preview" href="{file}" target="_blank" rel="noreferrer"><img src="{file}" alt="{title}" loading="lazy"></a>
  <div class="caption"><strong>{title}</strong><span class="badge">{status}</span></div>
  <div class="meta"><span>{area}</span><a href="{file}" target="_blank" rel="noreferrer">Open full size</a></div>
  <code>{name}</code>
</article>'''


def main() -> None:
    rows = collect_images()
    areas = sorted({str(row["area"]) for row in rows})
    counts = {area: sum(row["area"] == area and row["current"] for row in rows) for area in areas}
    nav = "".join(f'<button type="button" data-filter="{escape(area, quote=True)}">{escape(area)} <span>{counts[area]}</span></button>' for area in areas)
    cards = "\n".join(render_card(row) for row in rows)
    page = f'''<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Dynamic Solvents workspace — design review pack</title>
  <style>
    :root {{ color-scheme: light; font-family: Inter, "Inter Tight", Arial, sans-serif; color: #101a2d; background: #f5f8fc; }}
    * {{ box-sizing: border-box; }} body {{ margin: 0; }}
    header {{ background: #071f38; color: #fff; padding: 28px clamp(18px, 4vw, 56px); }}
    header h1 {{ margin: 0 0 8px; font-size: clamp(23px, 3vw, 34px); }}
    header p {{ max-width: 920px; line-height: 1.55; color: #d9e8f6; margin: 6px 0; }}
    main {{ max-width: 1600px; margin: auto; padding: 22px clamp(14px, 3vw, 40px) 64px; }}
    .gate {{ border: 1px solid #9cc8f2; border-radius: 10px; background: white; padding: 14px 18px; margin-bottom: 18px; line-height: 1.5; }}
    .gate strong {{ color: #064ba5; }}
    .shell {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; margin: 16px 0 24px; }}
    .shell div {{ background: #fff; border: 1px solid #d5e4f2; border-radius: 8px; padding: 12px; }}
    .shell b {{ display: block; font-size: 13px; color: #536982; margin-bottom: 5px; }}
    .shell span {{ font-weight: 700; }}
    .toolbar {{ display: flex; gap: 12px; flex-wrap: wrap; align-items: center; margin: 20px 0 14px; }}
    input[type=search] {{ flex: 1 1 250px; min-height: 42px; border: 1px solid #9eb6cd; border-radius: 8px; padding: 8px 12px; font: inherit; background: white; }}
    label {{ display: inline-flex; gap: 8px; align-items: center; min-height: 42px; }}
    nav {{ display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 18px; }}
    nav button {{ border: 1px solid #b9d1e9; border-radius: 8px; background: #fff; color: #0756b2; padding: 8px 11px; font: inherit; cursor: pointer; }}
    nav button[aria-pressed=true] {{ background: #0c4e91; border-color: #0c4e91; color: #fff; }}
    nav span {{ opacity: .75; }}
    section h2 {{ margin: 26px 0 12px; font-size: 21px; }}
    .grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 14px; }}
    .card {{ border: 1px solid #d8e4ef; background: #fff; border-radius: 10px; padding: 10px; box-shadow: 0 2px 10px rgb(16 26 45 / 5%); }}
    .preview {{ display: block; border-radius: 7px; overflow: hidden; background: #eef4fa; }}
    .preview img {{ display: block; width: 100%; max-height: 480px; object-fit: contain; }}
    .caption, .meta {{ display: flex; justify-content: space-between; gap: 8px; align-items: center; margin-top: 9px; }}
    .caption strong {{ font-size: 14px; }}
    .badge {{ white-space: nowrap; color: #0756b2; background: #edf5ff; border-radius: 5px; padding: 3px 6px; font-size: 11px; }}
    .meta {{ font-size: 12px; color: #56687d; }} a {{ color: #0756b2; }}
    code {{ display: block; margin-top: 8px; color: #758396; font-size: 10px; overflow-wrap: anywhere; }}
    .hidden {{ display: none !important; }}
    @media (max-width: 540px) {{ .grid {{ grid-template-columns: 1fr; }} header {{ padding: 20px 16px; }} main {{ padding-inline: 12px; }} }}
  </style>
</head>
<body>
  <header>
    <h1>Dynamic Solvents workspace — complete design review pack</h1>
    <p>Local-only design references for staff, clients, drivers, and subcontractors. Synthetic records only. This gallery is separate from the application preview and does not contact live services.</p>
    <p>Review this pack as one batch. Drafts are proposals and are not locked by generation. Existing approved references remain historical approvals; the updated shared shell applies only where a new shell draft is selected.</p>
  </header>
  <main>
    <div class="gate"><strong>Design gate:</strong> Application UI implementation starts only after every in-scope view is reviewed, revised as needed, and locked. Image composition is paired with the measurements and behavior contracts below; where generated raster proportions are approximate, the stated numeric shell contract controls the review decision.</div>
    <div class="shell" aria-label="Shared shell measurements">
      <div><b>Expanded desktop sidebar</b><span>220 px</span></div><div><b>Collapsed desktop rail</b><span>64 px</span></div><div><b>Mobile drawer</b><span>min(288px, 84vw)</span></div><div><b>Desktop navigation row</b><span>42 px</span></div><div><b>Mobile touch target</b><span>44 px</span></div><div><b>Icon size</b><span>18 px</span></div><div><b>Desktop Sign out</b><span>116 × 38 px, flat red</span></div><div><b>Mobile Sign out</b><span>44 px high</span></div>
    </div>
    <div class="gate"><strong>Motion:</strong> See <a href="../workspace-motion-spec.md">workspace-motion-spec.md</a> for durations, easing, cancellation, keyboard focus, and reduced-motion rules. Unsupported ideas (including vacancy restore, client clarification without a model field, and fleet availability/conflict without a contract) are excluded from screen designs.</div>
    <div class="toolbar"><input id="search" type="search" placeholder="Find a page, role, state, or filename" aria-label="Search design references"><label><input id="draftsOnly" type="checkbox"> Drafts only</label><label><input id="older" type="checkbox"> Include older draft versions</label></div>
    <nav aria-label="Filter reference group"><button type="button" data-filter="all" aria-pressed="true">All groups <span>{sum(counts.values())}</span></button>{nav}</nav>
    {''.join(f'<section class="group" data-group="{escape(area, quote=True)}"><h2>{escape(area)}</h2><div class="grid">' + ''.join(render_card(row) for row in rows if row["area"] == area) + '</div></section>' for area in areas)}
  </main>
  <script>
    const search = document.querySelector('#search');
    const draftsOnly = document.querySelector('#draftsOnly');
    const older = document.querySelector('#older');
    const buttons = [...document.querySelectorAll('nav button')];
    let active = 'all';
    function update() {{
      const query = search.value.trim().toLowerCase();
      for (const card of document.querySelectorAll('.card')) {{
        const groupMatch = active === 'all' || card.dataset.area === active;
        const statusMatch = !draftsOnly.checked || card.dataset.status === 'Draft';
        const versionMatch = older.checked || card.dataset.current === 'latest' || card.dataset.status !== 'Draft';
        const textMatch = !query || card.textContent.toLowerCase().includes(query);
        card.classList.toggle('hidden', !(groupMatch && statusMatch && versionMatch && textMatch));
      }}
      for (const group of document.querySelectorAll('.group')) {{
        group.classList.toggle('hidden', [...group.querySelectorAll('.card')].every(card => card.classList.contains('hidden')));
      }}
    }}
    for (const button of buttons) button.addEventListener('click', () => {{
      active = button.dataset.filter;
      for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
      update();
    }});
    search.addEventListener('input', update); draftsOnly.addEventListener('change', update); older.addEventListener('change', update); update();
  </script>
</body>
</html>'''
    (PACK_DIR / "index.html").write_text(page, encoding="utf-8")
    print(f"Wrote {PACK_DIR / 'index.html'} with {len(rows)} images ({sum(bool(row['current']) for row in rows)} current references).")


if __name__ == "__main__":
    main()
