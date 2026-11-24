import type { ReactNode } from "react";
import styles from "./data-table.module.css";

export type Column<Row> = {
  key: string;
  header: ReactNode;
  /** Text used as the stacked-row label at 760 px or narrower. Defaults to header when it is a string. */
  mobileLabel?: string;
  /** Visually hide the header (it stays for screen readers), for example the Open job column. */
  headerHidden?: boolean;
  /** Fraction of the table width on desktop, for example "32%". */
  width?: string;
  align?: "start" | "end";
  render: (row: Row) => ReactNode;
};

export type DataTableProps<Row> = {
  caption: string;
  captionHidden?: boolean;
  columns: Column<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  /** Same-query refresh in flight (D-016 R1): rows stay, region is aria-busy. */
  busy?: boolean;
};

/** Hairline table that restyles into stacked rows at 760 px or narrower while staying a real table. */
export function DataTable<Row>({ caption, captionHidden = true, columns, rows, rowKey, busy = false }: DataTableProps<Row>) {
  return (
    <div className={styles.region} aria-busy={busy || undefined}>
      <table className={styles.table}>
        <caption className={captionHidden ? styles.hidden : styles.caption}>{caption}</caption>
        <colgroup>
          {columns.map((column) => <col key={column.key} style={column.width ? { width: column.width } : undefined} />)}
        </colgroup>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" data-align={column.align}>
                {column.headerHidden ? <span className={styles.hidden}>{column.header}</span> : column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((column) => (
                <td key={column.key} data-label={column.mobileLabel ?? (typeof column.header === "string" ? column.header : "")} data-col={column.key} data-align={column.align}>
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
