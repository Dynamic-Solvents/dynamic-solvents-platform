export type InboxItem={key:string;title:string;occurredAt:string;href:string;readAt:string|null};
export type InboxResponse={items:InboxItem[];unreadCount:number;hasMore:boolean;windowDays:90};
type Kind="staff"|"client"|"driver";
const uuid="[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";
/** Only destinations emitted by the scoped feed can become clickable links. */
export function notificationDestination(href:string,kind:Kind):string {
 const allowed=kind==="staff"?["/operations/partners","/operations/approvals","/operations/outsourcing","/operations/tools","/operations/enquiries"]:kind==="driver"?["/assignments"]:["/client/bookings","/client/documents"];
 if(allowed.includes(href)||(kind==="client"&&new RegExp(`^/client/jobs/${uuid}$`,"i").test(href)))return href;
 throw new Error("The notification destination could not be verified. Refresh your inbox.");
}
export function inboxResponse(value:unknown,kind:Kind):InboxResponse {
 if(!value||typeof value!=="object")throw new Error("The inbox response could not be verified. Try again.");
 const data=value as InboxResponse;
 if(!Array.isArray(data.items)||data.items.length>100||!Number.isSafeInteger(data.unreadCount)||data.unreadCount<0||typeof data.hasMore!=="boolean"||data.windowDays!==90)throw new Error("The inbox response could not be verified. Try again.");
 for(const item of data.items) {
  if(!item||typeof item.key!=="string"||!item.key.length||item.key.length>200||typeof item.title!=="string"||!item.title.length||typeof item.occurredAt!=="string"||!Number.isFinite(Date.parse(item.occurredAt))||typeof item.href!=="string"||(item.readAt!==null&&(typeof item.readAt!=="string"||!Number.isFinite(Date.parse(item.readAt)))))throw new Error("The inbox response could not be verified. Try again.");
  notificationDestination(item.href,kind);
 }
 return data;
}
