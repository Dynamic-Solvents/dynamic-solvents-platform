import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import {
  Block, Button, Checklist, DataTable, DetailPanel, Field, Lanes, NavStrip, Pill, RankedList,
  StateBlock, StatusPill, Toast, STATE_LABELS, STATUS_LABELS, type StatusTone, ConfirmPopover,
} from "../app/ds";
import { TidelinePreview } from "../app/ds-preview/preview";

const css = readFileSync(new URL("../app/ds/tokens.css", import.meta.url), "utf8");
const token = (name: string): string => {
  const value = css.match(new RegExp(`--ds-${name}: *([^;]+);`))?.[1];
  assert.ok(value, name);
  const alias = value.match(/^var\(--ds-([\w-]+)\)$/)?.[1];
  return alias ? token(alias) : value;
};
function luminance(hex: string) {
  return [1, 3, 5].reduce((total, i, n) => {
    const channel = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return total + [0.2126, 0.7152, 0.0722][n] * (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  }, 0);
}
function contrast(a: string, b: string) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}
const fn = () => {};
const pairs: Record<StatusTone, { stem: string; bg: string; foreground: string }> = {
  critical: { stem: "critical", bg: "#fcebeb", foreground: "#8a1f1f" },
  high: { stem: "high", bg: "#fef6e7", foreground: "#7a4f00" },
  ready: { stem: "ready", bg: "#eef4fb", foreground: "#1f5f8b" },
  dispatched: { stem: "dispatched", bg: "#eeedfe", foreground: "#3c3489" },
  completed: { stem: "completed", bg: "#eaf3de", foreground: "#27500a" },
  time_unknown: { stem: "unknown", bg: "#ffffff", foreground: "#3e4a58" },
  expected: { stem: "expected", bg: "#eef7ff", foreground: "#165fa6" },
};
for (const status of Object.keys(pairs) as StatusTone[]) {
  test(`StatusPill renders ${status} with its labelled AA token pair`, () => {
    const html = renderToStaticMarkup(<StatusPill status={status} detail="Fixture" />);
    const { stem, bg, foreground } = pairs[status];
    assert.ok(html.includes(`data-status="${status}">${STATUS_LABELS[status]} · Fixture`));
    const rule = css.split(`.ds-status[data-status="${status}"] {`)[1]?.split("}")[0];
    assert.ok(rule?.includes(`--ds-status-bg: var(--ds-${stem}-bg)`));
    assert.ok(rule?.includes(`--ds-status-text: var(--ds-${stem}-text)`));
    assert.equal(token(`${stem}-bg`), bg);
    assert.equal(token(`${stem}-text`), foreground);
    assert.ok(contrast(bg, foreground) >= 4.5);
    if (status === "time_unknown" || status === "expected") assert.match(rule, /border-style: dashed/);
    const repeated = renderToStaticMarkup(<StatusPill status={status} detail={STATUS_LABELS[status]} />);
    assert.ok(repeated.includes(`data-status="${status}">${STATUS_LABELS[status]}</span>`), "a detail that repeats the label is not shown twice");
  });
}
test("renders Button, Pill, Block and NavStrip with the correct semantics", () => {
  const html = renderToStaticMarkup(<Block title="Sample" variant="brand">
    <Pill>Fixture</Pill><Button disabled>Secondary action</Button>
    <NavStrip title="Today" counts={[{ label: "critical", value: 2 }]} actions={<Button>Upload</Button>} />
  </Block>);
  for (const snippet of ['data-variant="brand"', "Fixture</span>", 'type="button"', 'disabled=""', "<header", "<dt>critical</dt><dd>2</dd>"]) {
    assert.ok(html.includes(snippet), snippet);
  }
});
test("renders Lanes, RankedList, and DetailPanel with linked selection and unknown time", () => {
  const html = renderToStaticMarkup(<>
    <Lanes title="Schedule" lanes={[{ id: "port", name: "Port", entries: [
      { id: "release", label: "Release", status: "critical", time: "08:00", column: 3, span: 2 },
    ] }]} ticks={[{ column: 1, label: "06:00" }]} now={{ label: "Now", percent: 25 }}
      unknown={[{ id: "cutoff", label: "Cutoff" }]} selectedId="release" onSelect={fn} />
    <RankedList title="Ranked" items={[{ id: "release", title: "Release", status: "critical" }]} selectedId="release" onSelect={fn} />
    <RankedList title="Empty list" items={[]} onSelect={fn} />
    <DetailPanel title="Release order" reference="WO-2041" status={{ status: "expected" }}>Details</DetailPanel>
  </>);
  assert.equal(html.match(/aria-pressed="true"/g)?.length, 2);
  for (const snippet of ["No time given", "--ds-now:25%", "grid-column:3 / span 2", "<ol>", "No items to show.", "WO-2041", "Release order"]) {
    assert.ok(html.includes(snippet), snippet);
  }
});
test("renders Checklist, Field, and DataTable with textual feedback and associations", () => {
  const html = renderToStaticMarkup(<>
    <Checklist title="Checks" items={[{ label: "Confirm slot", state: "complete" }, { label: "Release order", state: "blocked" }]} />
    <Field id="reference" label="Reference" hint="Use WO prefix." error="Reference missing." aria-describedby="extra" required />
    <DataTable caption="Records" rows={[{ id: "WO-1" }]} rowKey={row => row.id}
      columns={[{ key: "id", label: "Reference", rowHeader: true, render: row => row.id }]} />
    <DataTable caption="Empty" rows={[]} rowKey={() => ""} columns={[{ key: "id", label: "Reference", render: () => null }]} />
  </>);
  for (const snippet of ['aria-invalid="true"', 'for="reference"', 'aria-describedby="extra reference-hint reference-error"', "Blocked</small>", "Complete</small>", '<th scope="row">WO-1', "No records to show."]) {
    assert.ok(html.includes(snippet), snippet);
  }
});
test("renders all StateBlock variants and each Toast announcement priority", () => {
  for (const [state, label] of Object.entries(STATE_LABELS)) {
    const html = renderToStaticMarkup(<StateBlock state={state as keyof typeof STATE_LABELS} title="Preview state" description="A description" action={<Button>Continue</Button>} />);
    assert.ok(html.includes(`data-state="${state}"`));
    assert.ok(html.includes(label));
    assert.ok(html.includes("Continue"));
  }
  for (const tone of ["error", "info", "success"] as const) {
    const html = renderToStaticMarkup(<Toast tone={tone} title="Feedback" onDismiss={fn} />);
    assert.ok(html.includes(tone === "error" ? 'role="alert"' : 'role="status"'));
    assert.ok(html.includes('aria-label="Dismiss: Feedback"'));
  }
});
test("uses AA brand/action and surface/border combinations; provides reduced motion and 44px controls", () => {
  for (const [foreground, background] of [["ink", "brand"], ["link", "white"], ["white", "navy"], ["meta", "white"]]) {
    assert.ok(contrast(token(foreground), token(background)) >= 4.5, foreground);
  }
  assert.ok(contrast(token("interactive-border"), token("white")) >= 3);
  assert.equal(token("target"), "44px");
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*animation: none; transition: none;/);
  assert.match(css, /:focus-visible/);
});
test("renders the data-free preview with the board, catalogue and motion samples", () => {
  const html = renderToStaticMarkup(<TidelinePreview />);
  for (const text of ["Component catalogue", "All examples are fictional", "Shape of the day", "ranked by risk", "Workspace states", "Motion samples"]) {
    assert.ok(html.includes(text), text);
  }
});

test("scroll reveal hides content only after the client marks html.reveal-ready, and never under reduced motion", () => {
  assert.doesNotMatch(css, /(^|\n)\[data-reveal\][^{]*\{[^}]*opacity:\s*0/, "no hidden state without .reveal-ready");
  assert.match(css, /\.reveal-ready \[data-reveal\] \{ opacity: 0;/);
  for (const variant of ["up", "left", "right", "zoom", "quiet"]) assert.match(css, new RegExp(`\\[data-reveal="${variant}"\\]`), variant);
  assert.match(css, /\.reveal-ready \[data-reveal\]\.is-revealed \{ opacity: 1; transform: none;/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.reveal-ready \[data-reveal\], \.ds-popover \{ animation: none; transition: none; transform: none; opacity: 1; \}/);
  const root = readFileSync(new URL("../app/ds/RevealRoot.tsx", import.meta.url), "utf8");
  assert.match(root, /prefers-reduced-motion: reduce/);
  assert.match(root, /unobserve/);
  const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
  assert.match(layout, /<RevealRoot \/>/);
});
test("confirm popover renders a closed, labelled trigger with no panel until opened", () => {
  const html = renderToStaticMarkup(<ConfirmPopover trigger="Sign out" title="Sign out?" confirmLabel="Sign out" onConfirm={() => {}} />);
  assert.match(html, /<button[^>]*aria-haspopup="dialog"[^>]*aria-expanded="false"[^>]*>Sign out<\/button>/);
  assert.doesNotMatch(html, /role="dialog"/);
  assert.match(css, /\.ds-popover\[data-placement="top-start"\] \{ transform-origin: bottom left; \}/);
  assert.match(css, /@keyframes ds-pop/);
});
