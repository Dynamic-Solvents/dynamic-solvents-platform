/** Query keys the Shipments list carries in its URL. View is always "all": the page lists every shipment. */
export const SHIPMENT_FILTER_KEYS = ["status", "owner", "q", "sort", "page", "pageSize"] as const;
