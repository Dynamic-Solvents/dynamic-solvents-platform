import { Anchor, ArrowCircleDown, ArrowCircleUp, Cube, Flag, MapPin, Package, Snowflake, Storefront, Truck, Warehouse } from "@phosphor-icons/react/dist/ssr";
import type { ComponentType } from "react";
import styles from "./type-tile.module.css";

type IconProps = { size?: number; weight?: "regular" | "bold" };

export const SERVICE_ICONS: Record<string, ComponentType<IconProps>> = {
  containerised: Cube,
  bulk: Package,
  reefer: Snowflake,
  general_road: Truck,
};

export const STOP_ICONS: Record<string, ComponentType<IconProps>> = {
  pickup: ArrowCircleUp,
  delivery: ArrowCircleDown,
  terminal: Anchor,
  depot: Warehouse,
  customer: Storefront,
  border: Flag,
  other: MapPin,
};

export type TypeTileProps = {
  kind: "service" | "stop";
  /** Raw value, for example "reefer" or "pickup". Unknown values use the neutral tile. */
  type: string;
  /** Visible text beside the tile. Required: colour never stands alone. */
  label: string;
  /** Hide the label visually (it stays for screen readers) when the same text is already beside the tile. */
  labelHidden?: boolean;
  size?: "sm" | "md";
};

/** Colour-coded type tile (D-021): service or stop type, never status. */
export function TypeTile({ kind, type, label, labelHidden = false, size = "md" }: TypeTileProps) {
  const icons = kind === "service" ? SERVICE_ICONS : STOP_ICONS;
  const Icon = icons[type] ?? MapPin;
  return (
    <span className={[styles.wrap, styles[size]].join(" ")}>
      <span className={styles.tile} data-kind={kind} data-type={type} aria-hidden="true">
        <Icon size={size === "sm" ? 13 : 15} weight="bold" />
      </span>
      <span className={labelHidden ? styles.hidden : styles.label}>{label}</span>
    </span>
  );
}

/** Small tag above a journey node or card (concept B), coloured like the matching tile. */
export function TagLabel({ kind, type, children }: { kind?: "service" | "stop"; type?: string; children: string }) {
  return (
    <span className={styles.tag} data-kind={kind} data-type={type}>
      {children}
    </span>
  );
}
