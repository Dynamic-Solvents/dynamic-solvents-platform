"use client";

import Link from "next/link";
import { useState } from "react";

export type DocumentGroup = { jobId: string; reference: string; summary: string;
  documents: { id: string; name: string; sharedAt: string; sharedLabel: string; isNew: boolean }[] };

const FileIcon = () => <span className="wp8-doc-icon" aria-hidden="true">
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5" /></svg>
</span>;

export function DocumentList({ groups }: { groups: DocumentGroup[] }) {
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<"newest" | "oldest">("newest");
  const needle = query.trim().toLowerCase();
  const shown = groups.map(group => ({ ...group, documents: group.documents.filter(doc =>
    !needle || doc.name.toLowerCase().includes(needle) || group.reference.toLowerCase().includes(needle)) }))
    .filter(group => group.documents.length);
  if (order === "oldest") shown.reverse().forEach(group => group.documents.reverse());

  return <>
    <div className="wp8-doc-filters" role="search">
      <label className="wp8-doc-search"><span className="wp8-visually-hidden">Search documents</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search by name or JOB number" /></label>
      <label className="wp8-doc-sort"><span className="wp8-visually-hidden">Sort documents</span>
        <select value={order} onChange={event => setOrder(event.target.value as "newest" | "oldest")}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label>
    </div>
    <p className="wp8-visually-hidden" role="status">{shown.reduce((n, group) => n + group.documents.length, 0)} documents shown</p>
    {shown.length ? shown.map(group => <section key={group.jobId} className="wp8-doc-group" aria-label={group.reference}>
      <header><span><b>{group.reference}</b> <span>· {group.summary}</span></span>
        <Link href={`/portal/shipments/${group.jobId}`}>Open shipment →</Link></header>
      <ul>{group.documents.map(doc => <li key={doc.id}>
        <FileIcon />
        <div><b>{doc.name}</b><small><time dateTime={doc.sharedAt}>Shared {doc.sharedLabel}</time></small></div>
        {doc.isNew ? <span className="wp8-doc-new">New</span> : <span />}
        <a className="wp8-doc-download" href={`/api/client/documents/${doc.id}`} aria-label={`Download ${doc.name}`}>Download</a>
      </li>)}</ul>
    </section>) : <p className="wp8-doc-none">No documents match “{query}”.</p>}
  </>;
}
