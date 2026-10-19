const validUuid=(value:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
export const staffHistoryKinds = ["source_reports","source_rows","source_refs","source_facts","source_verified","jobs","movements","execution_access","execution_reports","documents","enquiries","enquiry_history","staff_members","execution_absences","verified_documents","partners","verified_partners","outsourcing_movements"] as const;
export type HistoryCursor={at:string;id:string};
export function historyQuery(url:URL,kind=url.searchParams.get("kind"),parent=url.searchParams.get("parentId")) {
 if(!staffHistoryKinds.includes(kind as typeof staffHistoryKinds[number]))throw new Error("Choose a history collection.");
 const search=(url.searchParams.get("q")??"").trim();if(search.length>120)throw new Error("Search is too long.");
 if(parent&&!validUuid(parent))throw new Error("Invalid history context.");
 let before:HistoryCursor|null=null;const raw=url.searchParams.get("cursor");
 if(raw){if(raw.length>300)throw new Error("Invalid page.");const item=JSON.parse(raw);if(!item||typeof item.at!=="string"||!Number.isFinite(Date.parse(item.at))||typeof item.id!=="string"||!(validUuid(item.id)||/^\d{1,20}$/.test(item.id)))throw new Error("Invalid page.");before={at:item.at,id:item.id};}
 return {p_kind:kind,p_parent:parent,p_search:search,p_before:before};
}
