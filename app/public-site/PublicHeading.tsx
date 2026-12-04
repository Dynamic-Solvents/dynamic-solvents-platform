import { Fragment } from "react";

/** Server-rendered words retain the exact source text, spaces and natural wrapping. */
export function PublicHeading({ as: Tag, children, className, motion = true }: {
  as: "h1" | "h2"; children: string; className?: string; motion?: boolean;
}) {
  return <Tag className={className} data-heading-reveal={motion ? "" : undefined}>
    {motion ? children.split(/(\s+)/).flatMap(part => /\s/.test(part) ? [part] : part.split(/(?<=-)/)).map((part, index) => /\s/.test(part)
      ? <Fragment key={index}>{part}</Fragment>
      : <span className="ps-heading-word" key={index}>{part}</span>) : children}
  </Tag>;
}
