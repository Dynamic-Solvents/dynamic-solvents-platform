import { useId, type ButtonHTMLAttributes, type Ref, type CSSProperties, type InputHTMLAttributes, type ReactNode } from "react";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  ref?: Ref<HTMLButtonElement>;
  variant?: "primary" | "secondary" | "outline-light" | "ink";
};

export function Button({ variant = "primary", type = "button", className, ...props }: ButtonProps) {
  return <button {...props} type={type} className={["ds-button", className].filter(Boolean).join(" ")} data-variant={variant} />;
}

export type PillProps = { children: ReactNode };
export function Pill({ children }: PillProps) {
  return <span className="ds-pill ds-pill-neutral">{children}</span>;
}

// UI vocabulary, not database roles or shipment states.
export const STATUS_LABELS = {
  critical: "Critical",
  high: "High",
  ready: "Ready",
  dispatched: "Dispatched",
  completed: "Completed",
  time_unknown: "Time unknown",
  expected: "Expected",
} as const;
export type StatusTone = keyof typeof STATUS_LABELS;

export type StatusPillProps = { status: StatusTone; detail?: string };
export function StatusPill({ status, detail }: StatusPillProps) {
  return <span className="ds-pill ds-status" data-status={status}>
    {STATUS_LABELS[status]}{detail && detail !== STATUS_LABELS[status] ? ` · ${detail}` : ""}
  </span>;
}

export type BlockProps = { title?: string; children: ReactNode; variant?: "surface" | "navy" | "brand"; className?: string };
export function Block({ title, children, variant = "surface", className }: BlockProps) {
  return <div className={["ds-block", className].filter(Boolean).join(" ")} data-variant={variant}>
    {title && <h2>{title}</h2>}{children}
  </div>;
}

export type NavStripProps = {
  eyebrow?: string;
  title: ReactNode;
  counts: readonly { label: string; value: number; tone?: "critical" | "high" }[];
  actions?: ReactNode;
};

export function NavStrip({ eyebrow, title, counts, actions }: NavStripProps) {
  return <header className="ds-nav-strip">
    {eyebrow && <p className="ds-eyebrow">{eyebrow}</p>}
    <h2>{title}</h2>
    <div className="ds-strip-content">
      <dl className="ds-counts">{counts.map(({ label, value, tone }) =>
        <div key={label} data-tone={tone}><dt>{label}</dt><dd>{value}</dd></div>
      )}</dl>
      {actions && <div className="ds-actions">{actions}</div>}
    </div>
  </header>;
}

type LaneEntry = { id: string; label: string; status: StatusTone; time: string; column: number; span?: number };
type UnknownEntry = Pick<LaneEntry, "id" | "label">;
export type LanesProps = {
  title: string;
  description?: string;
  lanes: readonly { id: string; name: string; entries: readonly LaneEntry[] }[];
  /** Twelve equally sized timeline slots; callers format times in their chosen zone. */
  ticks: readonly { label: string; column: number }[];
  now?: { label: string; percent: number };
  unknown?: readonly UnknownEntry[];
  selectedId?: string;
  onSelect: (id: string) => void;
};

function timelineColumn(column: number, span = 1) {
  const start = Math.min(12, Math.max(1, Math.round(column) || 1));
  const width = Math.min(13 - start, Math.max(1, Math.round(span) || 1));
  return `${start} / span ${width}`;
}

export function Lanes({ title, description, lanes, ticks, now, unknown, selectedId, onSelect }: LanesProps) {
  const headingId = useId();
  const position = now && Math.min(100, Math.max(0, now.percent));
  const showNow = typeof position === "number" && Number.isFinite(position);
  const nowStyle = showNow ? { "--ds-now": `${position}%` } as CSSProperties : undefined;
  return <section className="ds-block ds-lanes" aria-labelledby={headingId} style={nowStyle}>
    <div className="ds-section-head"><h2 id={headingId}>{title}</h2>{description && <p>{description}</p>}</div>
    {showNow && <p className="ds-now-caption">{now?.label}</p>}
    <div className="ds-lane-row ds-lane-axis" aria-hidden="true">
      <div /><div className="ds-lane-track">{ticks.map(({ label, column }) =>
        <span key={column} style={{ gridColumn: timelineColumn(column) }}>{label}</span>
      )}</div>
    </div>
    {lanes.map(lane => <div className="ds-lane-row" key={lane.id}>
      <h3>{lane.name}</h3>
      <ul className="ds-lane-track" data-now={showNow || undefined}>
        {!lane.entries.length && <li className="ds-lane-empty">none</li>}
        {[...lane.entries].sort((a, b) => a.column - b.column).map(entry =>
          <li key={entry.id} style={{ gridColumn: timelineColumn(entry.column, entry.span) }}>
            <button type="button" className="ds-pill ds-status ds-lane-chip" data-status={entry.status} aria-pressed={selectedId === entry.id} onClick={() => onSelect(entry.id)}>
              <span>{entry.label}</span><small>{entry.time} · {STATUS_LABELS[entry.status]}</small>
            </button>
          </li>
        )}
      </ul>
    </div>)}
    {!!unknown?.length && <div className="ds-lane-row ds-lane-unknown">
      <h3>No time given</h3>
      <ul>{unknown.map(entry => <li key={entry.id}>
        <button type="button" className="ds-pill ds-status ds-lane-chip" data-status="time_unknown" aria-pressed={selectedId === entry.id} onClick={() => onSelect(entry.id)}>
          <span>{entry.label}</span><small>Time unknown</small>
        </button>
      </li>)}</ul>
    </div>}
  </section>;
}

type RankedItem = { id: string; title: string; description?: string; status: StatusTone; detail?: string };
export type RankedListProps = {
  title: string;
  items: readonly RankedItem[];
  selectedId?: string;
  onSelect: (id: string) => void;
  controls?: ReactNode;
  empty?: ReactNode;
};

export function RankedList({ title, items, selectedId, onSelect, controls, empty }: RankedListProps) {
  const id = useId();
  return <section className="ds-block ds-ranked" aria-labelledby={id}>
    <div className="ds-ranked-head"><h2 id={id}>{title}</h2>{controls}</div>
    {items.length ? <ol>{items.map(item =>
      <li key={item.id}><button type="button" className="ds-ranked-item" aria-pressed={item.id === selectedId} onClick={() => onSelect(item.id)}>
        <span><strong>{item.title}</strong>{item.description && <small>{item.description}</small>}</span>
        <StatusPill status={item.status} detail={item.detail} />
      </button></li>
    )}</ol> : empty ?? <p className="ds-ranked-empty">No items to show.</p>}
  </section>;
}

export type DetailPanelProps = { title: string; reference?: string; status?: StatusPillProps; children: ReactNode; actions?: ReactNode };
export function DetailPanel({ title, reference, status, children, actions }: DetailPanelProps) {
  const id = useId();
  return <section className="ds-block ds-detail" aria-labelledby={id}>
    <div className="ds-detail-head">
      <div>{reference && <p>{reference}</p>}<h2 id={id}>{title}</h2></div>
      {status && <StatusPill {...status} />}
    </div>
    {children}{actions && <div className="ds-actions">{actions}</div>}
  </section>;
}

export type ChecklistProps = { title: string; items: readonly { label: string; state: "complete" | "open" | "blocked" }[] };
const checkLabels = { complete: "Complete", open: "Open", blocked: "Blocked" } as const;
export function Checklist({ title, items }: ChecklistProps) {
  const id = useId();
  return <section className="ds-checklist" aria-labelledby={id}>
    <h3 id={id}>{title}</h3>
    <ul>{items.map(({ label, state }) => <li key={label}>
      <span data-state={state} aria-hidden="true">{state === "complete" ? "✓" : state === "blocked" ? "!" : "○"}</span>
      <span>{label}<small>{checkLabels[state]}</small></span>
    </li>)}</ul>
  </section>;
}

export type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: string;
  hint?: string;
  error?: string;
  type?: "text" | "email" | "tel" | "password" | "search" | "number" | "date" | "url";
};

export function Field({ label, hint, error, id, type = "text", "aria-describedby": describedBy, "aria-invalid": invalid, ...props }: FieldProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  return <div className="ds-field">
    <label htmlFor={fieldId}>{label}{props.required && <span aria-hidden="true"> (required)</span>}</label>
    {hint && <p id={hintId}>{hint}</p>}
    <input {...props} id={fieldId} type={type} aria-invalid={error ? true : invalid}
      aria-describedby={[describedBy, hint && hintId, error && errorId].filter(Boolean).join(" ") || undefined} />
    {error && <p id={errorId} data-error>{error}</p>}
  </div>;
}

export type DataTableProps<Row> = {
  caption: string;
  columns: readonly { key: string; label: string; render: (row: Row) => ReactNode; rowHeader?: boolean }[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  emptyMessage?: string;
};
export function DataTable<Row>({ caption, columns, rows, rowKey, emptyMessage = "No records to show." }: DataTableProps<Row>) {
  const captionId = useId();
  return <div className="ds-table-scroll" role="region" aria-labelledby={captionId} tabIndex={0}>
    <table className="ds-table">
      <caption id={captionId}>{caption}</caption>
      <thead><tr>{columns.map(column => <th key={column.key} scope="col">{column.label}</th>)}</tr></thead>
      <tbody>{rows.length ? rows.map(row => <tr key={rowKey(row)}>
        {columns.map(column => column.rowHeader
          ? <th key={column.key} scope="row">{column.render(row)}</th>
          : <td key={column.key}>{column.render(row)}</td>)}
      </tr>) : <tr><td colSpan={columns.length}>{emptyMessage}</td></tr>}</tbody>
    </table>
  </div>;
}

export const STATE_LABELS = { empty: "Empty", loading: "Loading", offline: "Offline", denied: "Access denied", error: "Could not complete" } as const;
export type StateBlockProps = { state: keyof typeof STATE_LABELS; title: string; description: string; action?: ReactNode };
export function StateBlock({ state, title, description, action }: StateBlockProps) {
  return <div className="ds-state" data-state={state}>
    <div role={state === "loading" ? "status" : undefined}>
      <Pill>{STATE_LABELS[state]}</Pill>
      <h3>{title}</h3><p>{description}</p>
    </div>
    {action}
  </div>;
}

export type ToastProps = { tone: "success" | "info" | "error"; title: string; description?: string; onDismiss?: () => void };
export function Toast({ tone, title, description, onDismiss }: ToastProps) {
  return <div className="ds-toast" data-tone={tone}>
    <div role={tone === "error" ? "alert" : "status"}><strong>{title}</strong>{description && <p>{description}</p>}</div>
    {onDismiss && <Button variant="secondary" aria-label={`Dismiss: ${title}`} onClick={onDismiss}>Dismiss</Button>}
  </div>;
}
