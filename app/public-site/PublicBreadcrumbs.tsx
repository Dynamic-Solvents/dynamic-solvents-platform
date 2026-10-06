import type { PageData } from "./content";
import { PublicLink } from "./PublicLink";
import { publicBreadcrumbs } from "./seo";

export function PublicBreadcrumbs({ page }: { page: PageData }) {
  const items = publicBreadcrumbs(page);
  if (!items.length) return null;
  return <nav className="ps-breadcrumbs ps-shell" aria-label="Breadcrumb">
    <ol>{items.map((item, index) => <li key={item.href}>
      {index > 0 && <span aria-hidden="true" className="ps-breadcrumb-divider">/</span>}
      {index === items.length - 1
        ? <span aria-current="page">{item.label}</span>
        : <PublicLink href={item.href}>{item.label}</PublicLink>}
    </li>)}</ol>
  </nav>;
}
