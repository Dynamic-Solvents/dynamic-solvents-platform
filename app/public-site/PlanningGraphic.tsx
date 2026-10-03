import { graphicPaths } from "./graphic-design";

const stages = {
  home: [
    ["Cargo brief", "Share the cargo requirements."],
    ["Route review", "Assess the route, handling and documents."],
    ["Movement plan", "Clarify the next steps."],
  ],
  coverage: [
    ["Collection", "Share your collection point, cargo and readiness."],
    ["Route review", "Assess the route, cargo and documents."],
    ["Delivery", "Clarify the movement and next steps."],
  ],
} as const;

export function PlanningGraphic({ kind }: { kind: "home" | "coverage" }) {
  const home = kind === "home";
  const nodes = home ? [[200, 150], [360, 66], [540, 148]] : [[40, 160], [280, 96], [520, 160]];
  const [x, y] = nodes[2];
  return <figure className={"ps-plan-figure ps-plan-figure--" + kind} data-plan-graphic={kind}
    data-figure-id={home ? "coverage" : "schematic"} data-duration={home ? 4.8 : 2.8}
    aria-labelledby={"ps-plan-" + kind + "-caption"}>
    <div className="ps-graphic-frame" data-graphic-frame="">
      <svg viewBox={home ? "0 0 750 220" : "0 0 560 240"} fill="none" aria-hidden="true" focusable="false">
        {home && <path className="ps-permanent-route" d="M20 166 C110 166 162 166 200 150 M540 148 C610 148 670 84 730 92" />}
        {graphicPaths[kind].map((d, index) => <path key={d} className="ps-graphic-draw" d={d} data-graphic-path={kind + (index ? "-b" : "-a")} />)}
        {nodes.map(([cx, cy], index) => <circle key={cx} className="ps-graphic-node" data-graphic-node={index} cx={cx} cy={cy} r="6" />)}
        <g className="ps-cargo-packet" data-cargo-packet="" transform={`translate(${x},${y - 17})`}>
          <rect x={home ? -24 : -12} y={home ? -15 : -9} width={home ? 48 : 24} height={home ? 30 : 18} rx="2" />
          <path d={home ? "M-18 -12 V12 M-12 -12 V12 M-6 -12 V12 M0 -12 V12 M6 -12 V12 M12 -12 V12 M18 -12 V12" : "M-6 -7 V7 M0 -7 V7 M6 -7 V7"} />
        </g>
      </svg>
    </div>
    <figcaption id={"ps-plan-" + kind + "-caption"} className={"ps-graphic-labels ps-graphic-labels--" + kind}>
      {stages[kind].map(([title, body], index) => <div key={title}>
        <span className="ps-graphic-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
        <strong>{title}</strong><p>{body}</p>
      </div>)}
    </figcaption>
  </figure>;
}
