import assert from "node:assert/strict";
import test from "node:test";
import { inboxResponse,notificationDestination } from "../lib/profile/notifications";
import { safeWorkspaceReturnPath } from "../lib/account-security/policy";
const id="10000000-0000-4000-8000-000000000001";
test("notification links cannot escape their role or become external redirects",()=>{
 for(const bad of ["https://evil.example/","//evil.example/","/operations/people","/client/jobs/not-a-uuid","/client/documents?next=https://evil.example","javascript:alert(1)"])assert.throws(()=>notificationDestination(bad,"client"));
 assert.equal(notificationDestination(`/client/jobs/${id}`,"client"),`/client/jobs/${id}`);
 assert.throws(()=>notificationDestination("/client/bookings","driver"));
 assert.throws(()=>notificationDestination("/operations/approvals","driver"));
 for(const kind of ["staff","client","driver"])assert.equal(safeWorkspaceReturnPath(`/notifications/${kind}`),`/notifications/${kind}`);
 assert.equal(safeWorkspaceReturnPath("/notifications/admin"),"/operations");
});
test("notification response validation preserves microsecond cursors and rejects unconfirmed or unsafe data",()=>{
 const item={key:`client-update:${id}`,title:"Collection confirmed",occurredAt:"2026-10-17T20:01:02.123456+00:00",href:`/client/jobs/${id}`,readAt:null};
 const body={items:[item],unreadCount:1,hasMore:false,windowDays:90};
 assert.equal(inboxResponse(body,"client").items[0].occurredAt,item.occurredAt);
 for(const invalid of [{...body,unreadCount:-1},{...body,unreadCount:1.1},{...body,items:[{...item,href:"/operations/tools"}]},{...body,items:[{...item,readAt:"unconfirmed"}]},{...body,items:[{...item,occurredAt:"invalid"}]},{...body,windowDays:30}])assert.throws(()=>inboxResponse(invalid,"client"));
});
