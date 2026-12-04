import { Fragment } from "react";
import { PublicLink } from "./PublicLink";
import type { CopyBlock, CopyInline, CopyNode } from "./content";

function unreachable(value: never): never {
  throw new Error("Unsupported public copy node: " + JSON.stringify(value));
}

export function InlineCopy({ nodes }: { nodes: readonly CopyInline[] }) {
  return <>{nodes.map((node, index) => {
    switch (node.type) {
      case "text": return <Fragment key={index}>{node.text}</Fragment>;
      case "strong": return <strong key={index}>{node.text}</strong>;
      case "link": {
        const external = /^https?:/.test(node.href);
        return external
          ? <a key={index} href={node.href} target="_blank" rel="noreferrer">{node.text}</a>
          : /^(mailto:|tel:)/.test(node.href)
            ? <a key={index} href={node.href}>{node.text}</a>
            : <PublicLink key={index} href={node.href}>{node.text}</PublicLink>;
      }
      default: return unreachable(node);
    }
  })}</>;
}

export function CopyNodes({ nodes, reveal = false }: { nodes: readonly CopyNode[]; reveal?: boolean }) {
  return <>{nodes.map((node, index) => {
    const motion = reveal ? "group" : undefined;
    switch (node.type) {
      case "paragraph": return <p key={index} data-reveal={motion}><InlineCopy nodes={node.children} /></p>;
      case "list": return <ul key={index} data-reveal={motion}>{node.items.map((item, itemIndex) => <li key={itemIndex}><InlineCopy nodes={item} /></li>)}</ul>;
      case "heading": return <h3 key={index} data-reveal={motion}>{node.text}</h3>;
      default: return unreachable(node);
    }
  })}</>;
}

export function PublicCopy({ blocks, reveal = false, className = "" }: {
  blocks: readonly CopyBlock[]; reveal?: boolean; className?: string;
}) {
  return <div className={"ps-public-copy" + (className ? " " + className : "")}>
    {blocks.map((block, index) => <div className="ps-copy-block" key={block.editorialLabel}>
      {index > 0 && <h3 className="ps-copy-subheading" data-reveal={reveal ? "group" : undefined}>{block.heading}</h3>}
      <CopyNodes nodes={block.nodes} reveal={reveal} />
    </div>)}
  </div>;
}
