import { graphicPaths, graphicStories, planeOffsets, type GraphicKind } from "./graphic-design";

export function RouteGraphic({ kind, animate = true }: { kind: string; animate?: boolean }) {
  if (!(kind in graphicPaths)) throw new Error("Unknown public graphic: " + kind);
  const key = kind as GraphicKind;
  const story = animate ? graphicStories[kind as keyof typeof graphicStories] : undefined;
  const planes = planeOffsets[kind as keyof typeof planeOffsets] as Record<string, { x: number; y: number; window: readonly number[] }> | undefined;
  return <figure className={"ps-route-graphic" + (!story ? " ps-static-graphic" : "")}
    data-plan-graphic={story ? kind : undefined} data-figure-id={story ? story.sectionId : undefined}
    data-duration={story?.seconds} aria-hidden="true">
    <div className="ps-graphic-frame" data-graphic-frame="">
      <svg viewBox="0 0 560 240" fill="none" focusable="false">
        {graphicPaths[key].map((d, index) => <path key={index} d={d} data-graphic-path={story ? String(index) : undefined}
          data-plane-x={planes?.[index]?.x} data-plane-y={planes?.[index]?.y}
          data-plane-start={planes?.[index]?.window[0]} data-plane-end={planes?.[index]?.window[1]} />)}
      </svg>
    </div>
  </figure>;
}
