// Pure helpers for the design-token pipeline (D-011). No file system access here,
// so tests can feed in-memory inputs. scripts/build-tokens.mjs and
// scripts/check-design-tokens.mjs do the reading and writing.

export const TOKENS_PATH = "planning/design/brand/tokens.json";
export const SITE_BASELINE_PATH = "planning/design/brand/site-baseline.json";
export const WORKSPACE_CSS_PATH = "app/ds/tokens.css";
export const SITE_CSS_PATH = "app/public-site.css";
export const DS_DIR = "app/ds";
export const STATUS_MAP_PATH = "app/ds/status-map.ts";
/** Folders whose source must use tokens only (no raw colours). */
export const TOKEN_ONLY_DIRS = ["app/ds", "app/design"];

export const STATES = ["rest", "hover", "active", "selected", "focus", "disabled", "invalid", "pending"];
const COLOR_PROPS = ["bg", "fg", "border", "indicator"];
export const MIN_RATIO = { text: 4.5, ui: 3 };

const REF = /^\{([a-z0-9.-]+)\}$/i;
const isMeta = (key) => key.startsWith("$");

// ---------- references ----------

function lookup(workspace, path) {
  let node = workspace;
  for (const part of path.split(".")) {
    if (node == null || typeof node !== "object" || !(part in node)) throw new Error(`Unknown token reference {${path}}`);
    node = node[part];
  }
  if (node && typeof node === "object" && "value" in node) node = node.value;
  if (typeof node !== "string") throw new Error(`Token reference {${path}} does not point at a value`);
  return node;
}

/** Resolve a value (or chain of references) to its final literal. */
export function resolveValue(workspace, value, seen = new Set()) {
  const match = typeof value === "string" ? value.match(REF) : null;
  if (!match) return value;
  if (seen.has(match[1])) throw new Error(`Circular token reference {${match[1]}}`);
  seen.add(match[1]);
  return resolveValue(workspace, lookup(workspace, match[1]), seen);
}

/** A reference becomes a var() of the token it names, so the cascade keeps one source per value. */
function cssValue(workspace, value, prefix) {
  const match = typeof value === "string" ? value.match(REF) : null;
  if (!match) return value;
  lookup(workspace, match[1]);
  return `var(${prefix}${match[1].replaceAll(".", "-")})`;
}

// ---------- site block ----------

const SITE_BLOCK = /^(\.public-site\{)((?:--ps-[a-z0-9-]+:[^;}]+;)+)/;

export function siteDeclarations(tokens) {
  const { prefix, tokens: values } = tokens.site;
  return Object.entries(values).map(([name, value]) => [`${prefix}${name}`, value]);
}

export function buildSiteBlock(tokens) {
  return siteDeclarations(tokens).map(([name, value]) => `${name}:${value};`).join("");
}

/** Read the leading run of --ps-* declarations that opens the .public-site rule. */
export function readSiteBlock(css) {
  const match = css.match(SITE_BLOCK);
  if (!match) throw new Error("app/public-site.css no longer opens with `.public-site{--ps-…;}`; the site token block cannot be located");
  return [...match[2].matchAll(/(--ps-[a-z0-9-]+):([^;]+);/g)].map((m) => [m[1], m[2]]);
}

export function applySiteBlock(css, tokens) {
  if (!SITE_BLOCK.test(css)) readSiteBlock(css);
  return css.replace(SITE_BLOCK, (_, open) => `${open}${buildSiteBlock(tokens)}`);
}

export function allSiteDeclarations(css) {
  return [...css.matchAll(/(--ps-[a-z0-9-]+):([^;}]+)/g)].map((m) => [m[1], m[2]]);
}

// ---------- workspace CSS ----------

function rgbParts(hex) {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
  if (!/^[0-9a-f]{6}$/i.test(full)) throw new Error(`Not a 6-digit hex colour: ${hex}`);
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
}

function shadowValue(workspace, shadow) {
  if (typeof shadow === "string") return shadow;
  const [r, g, b] = rgbParts(resolveValue(workspace, shadow.color));
  return `${shadow.x} ${shadow.y} ${shadow.blur} ${shadow.spread} rgb(${r} ${g} ${b} / ${shadow.alpha})`;
}

export function workspaceDeclarations(tokens) {
  const ws = tokens.workspace;
  const p = ws.prefix;
  const v = (value) => cssValue(ws, value, p);
  const decls = [];
  const mobile = [];
  const section = (title) => decls.push({ comment: title });
  const add = (name, value) => decls.push([`${p}${name}`, value]);

  section("Colour roles");
  for (const [name, def] of Object.entries(ws.color)) if (!isMeta(name)) add(`color-${name}`, v(def.value));

  section("Status pairs (text badge; colour is never the only signal)");
  for (const [name, pair] of Object.entries(ws.status)) {
    if (isMeta(name)) continue;
    add(`status-${name}-fg`, v(pair.fg));
    add(`status-${name}-bg`, v(pair.bg));
  }

  section("Type tiles (service and stop type; never status)");
  for (const [group, entries] of Object.entries(ws.tile ?? {})) {
    if (isMeta(group)) continue;
    for (const [name, pair] of Object.entries(entries)) {
      if (isMeta(name)) continue;
      add(`tile-${group}-${name}-fg`, v(pair.fg));
      add(`tile-${group}-${name}-bg`, v(pair.bg));
    }
  }

  section("Focus");
  add("focus-width", ws.focus.width);
  for (const tone of ["light", "nav"]) {
    add(`focus-${tone}-color`, v(ws.focus[tone].color));
    add(`focus-${tone}-offset`, ws.focus[tone].offset);
  }

  section("States (rest, hover, active, selected, focus, disabled, invalid, pending)");
  for (const [role, states] of Object.entries(ws.state)) {
    if (isMeta(role)) continue;
    for (const state of STATES) {
      const def = states[state];
      if (!def || def.na) continue;
      if (def.ring) {
        add(`state-${role}-${state}-ring`, `var(${p}focus-${def.ring}-color)`);
        continue;
      }
      for (const prop of COLOR_PROPS) if (def[prop]) add(`state-${role}-${state}-${prop}`, v(def[prop]));
    }
  }

  section("Space (4 px scale) and sizes");
  for (const [k, value] of Object.entries(ws.space)) if (!isMeta(k)) add(`space-${k}`, value);
  for (const [k, value] of Object.entries(ws.size)) add(`size-${k}`, value);

  section("Radius and shadow");
  for (const [k, value] of Object.entries(ws.radius)) add(`radius-${k}`, value);
  for (const [k, value] of Object.entries(ws.shadow)) if (!isMeta(k)) add(`shadow-${k}`, shadowValue(ws, value));

  section("Font and type scale");
  add("font-family", ws.font.family);
  add("font-features", ws.font.features);
  add("font-numeric", ws.font.numeric);
  for (const [k, value] of Object.entries(ws.font.weight)) add(`font-weight-${k}`, value);
  for (const [role, t] of Object.entries(ws.type)) {
    if (isMeta(role)) continue;
    for (const key of ["size", "line", "weight", "tracking"]) add(`type-${role}-${key}`, t[key]);
    if (t.mobile) for (const [key, value] of Object.entries(t.mobile)) mobile.push([`${p}type-${role}-${key}`, value]);
  }
  return { decls, mobile };
}

export function buildWorkspaceCss(tokens) {
  const ws = tokens.workspace;
  const p = ws.prefix;
  const sel = ws.selector;
  const { decls, mobile } = workspaceDeclarations(tokens);
  const body = decls.map((d) => (Array.isArray(d) ? `  ${d[0]}: ${d[1]};` : `\n  /* ${d.comment} */`)).join("\n");
  const focusable = ":is(a, button, input, select, textarea, summary, [tabindex])";
  return `/* GENERATED FILE. Do not edit.
 * Source: ${TOKENS_PATH} (version ${tokens.version})
 * Build:  npm run tokens:build   Check: npm run check:tokens
 * Scope:  ${sel} only. No route applies this class until slice 3 (PLAN.md).
 * Look:   Studio (D-018 to D-027). Light mode only; override this group for a dark theme.
 * Font:   "Inter Tight" is the variable face declared in app/body-font.css.
 */

${sel} {${body}
}

@media (max-width: ${ws.mobileMaxWidth}) {
  ${sel} {
${mobile.map(([n, value]) => `    ${n}: ${value};`).join("\n")}
  }
}

${sel} {
  font-family: var(${p}font-family);
  font-size: var(${p}type-body-size);
  line-height: var(${p}type-body-line);
  font-kerning: normal;
  font-feature-settings: var(${p}font-features);
}

${sel} :where(button, input, select, textarea) {
  font-family: inherit;
  font-feature-settings: inherit;
}

/* Tabular numerals for references, money and times. */
${sel} :where(time, data, .ds-num) {
  font-variant-numeric: var(${p}font-numeric);
}

/* Read-only journey canvas dot grid (D-023). */
${sel} .ds-canvas {
  background-color: var(${p}color-surface);
  background-image: radial-gradient(var(${p}color-canvas-dot) 1px, transparent 1px);
  background-size: var(${p}size-canvas-dot-gap) var(${p}size-canvas-dot-gap);
}

/* Focus on light surfaces: 2 px action outline, 2 px outside. */
${sel} ${focusable}:focus-visible {
  outline: var(${p}focus-width) solid var(${p}focus-light-color);
  outline-offset: var(${p}focus-light-offset);
}

/* Sidebar items sit flush: the same action ring, inset 2 px. */
${sel} [data-ds-tone="nav"] ${focusable}:focus-visible {
  outline-color: var(${p}focus-nav-color);
  outline-offset: var(${p}focus-nav-offset);
}
`;
}

/** Typed domain-status → status-pair map for components (D-021). Labels never live here. */
export function buildStatusMapTs(tokens) {
  const ws = tokens.workspace;
  const tones = Object.keys(ws.status).filter((name) => !isMeta(name));
  const domains = Object.entries(ws.statusMap).filter(([name]) => !isMeta(name));
  for (const [domain, map] of domains) {
    for (const [status, tone] of Object.entries(map)) {
      if (!tones.includes(tone)) throw new Error(`statusMap.${domain}.${status} uses unknown status pair "${tone}"`);
    }
  }
  const body = domains
    .map(([domain, map]) => `  ${domain}: {\n${Object.entries(map).map(([status, tone]) => `    ${status}: "${tone}",`).join("\n")}\n  },`)
    .join("\n");
  return `// GENERATED FILE. Do not edit.
// Source: ${TOKENS_PATH} (workspace.statusMap, version ${tokens.version})
// Build:  npm run tokens:build   Check: npm run check:tokens

export const STATUS_TONES = [${tones.map((tone) => `"${tone}"`).join(", ")}] as const;
export type StatusTone = (typeof STATUS_TONES)[number];

export const STATUS_MAP = {
${body}
} as const satisfies Record<string, Record<string, StatusTone>>;

export type StatusDomain = keyof typeof STATUS_MAP;

/** The pill tone for a domain status. Unknown statuses fall back to neutral and still show their raw label. */
export function statusTone(domain: StatusDomain, status: string): StatusTone {
  const map: Record<string, StatusTone> = STATUS_MAP[domain];
  return map[status] ?? "neutral";
}
`;
}

// ---------- contrast ----------

export function relativeLuminance(hex) {
  return rgbParts(hex)
    .map((c) => c / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
}

export function contrastRatio(a, b) {
  const [x, y] = [relativeLuminance(a), relativeLuminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Every declared pair: explicit list, every status and tile pair, and every state fg/bg. */
export function collectContrastPairs(tokens) {
  const ws = tokens.workspace;
  const pairs = tokens.contrast.pairs.map((pair) => ({ ...pair, source: "declared" }));
  for (const [name, pair] of Object.entries(ws.status)) {
    if (!isMeta(name)) pairs.push({ id: `status-${name}`, kind: "text", fg: pair.fg, bg: pair.bg, source: "status" });
  }
  for (const [group, entries] of Object.entries(ws.tile ?? {})) {
    if (isMeta(group)) continue;
    for (const [name, pair] of Object.entries(entries)) {
      if (!isMeta(name)) pairs.push({ id: `tile-${group}-${name}`, kind: "text", fg: pair.fg, bg: pair.bg, source: "tile" });
    }
  }
  for (const [role, states] of Object.entries(ws.state)) {
    if (isMeta(role)) continue;
    for (const state of STATES) {
      const def = states[state];
      if (def?.fg && def?.bg) pairs.push({ id: `state-${role}-${state}`, kind: "text", fg: def.fg, bg: def.bg, source: "state" });
    }
  }
  return pairs.map((pair) => {
    const fg = resolveValue(ws, pair.fg);
    const bg = resolveValue(ws, pair.bg);
    const ratio = contrastRatio(fg, bg);
    const min = MIN_RATIO[pair.kind];
    if (!min) throw new Error(`Contrast pair ${pair.id} has unknown kind ${pair.kind}`);
    const problems = [];
    if (ratio < min) problems.push(`below ${min}:1`);
    if (pair.expected !== undefined && Math.round(ratio * 100) / 100 !== pair.expected) problems.push(`expected ${pair.expected}:1`);
    return { ...pair, fgHex: fg, bgHex: bg, ratio, min, ok: problems.length === 0, problems };
  });
}

// ---------- state coverage ----------

export function stateCoverageProblems(tokens) {
  const problems = [];
  for (const [role, states] of Object.entries(tokens.workspace.state)) {
    if (isMeta(role)) continue;
    for (const state of STATES) {
      const def = states[state];
      if (!def) problems.push(`${role}: missing ${state} (give values or {"na": reason})`);
      else if ("na" in def && !String(def.na).trim()) problems.push(`${role}: ${state} is n/a without a reason`);
    }
    for (const extra of Object.keys(states)) if (!STATES.includes(extra)) problems.push(`${role}: unknown state ${extra}`);
  }
  return problems;
}

// ---------- no raw colours ----------

const HEX = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![0-9a-z_-])/gi;
const COLOR_FN = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/gi;

/** Return {line, match} for each raw colour literal in a text. */
export function findRawColours(text) {
  const hits = [];
  text.split("\n").forEach((line, index) => {
    for (const m of line.matchAll(HEX)) hits.push({ line: index + 1, match: m[0] });
    for (const m of line.matchAll(COLOR_FN)) hits.push({ line: index + 1, match: m[0] });
  });
  return hits;
}
