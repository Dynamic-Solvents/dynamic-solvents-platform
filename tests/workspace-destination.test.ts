import assert from 'node:assert/strict';
import test from 'node:test';
import { workspaceDestination } from '../lib/profile/destination';

test('role homes and authorised notification returns survive authentication',()=>{
 for(const [role,home] of [['administrator','/operations/overview'],['director','/operations/director'],['coordinator','/operations']] as const){
  assert.equal(workspaceDestination('staff',role,undefined),home);
  assert.equal(workspaceDestination('staff',role,'/notifications/staff'),'/notifications/staff');
  assert.equal(workspaceDestination('staff',role,'/operations'),'/operations');
 }
 for(const [kind,home] of [['client','/client'],['driver','/assignments']] as const){
  assert.equal(workspaceDestination(kind,kind,undefined),home);
  assert.equal(workspaceDestination(kind,kind,`/notifications/${kind}`),`/notifications/${kind}`);
  assert.equal(workspaceDestination(kind,kind,'/operations/people'),home);
 }
});
test('a local but wrong-role or malformed destination never gains authority',()=>{
 for(const p of ['https://evil.example','//evil.example','/operations/people','/operations/approvals','/assignments/manage','/notifications/client','/settings?next=//evil.example'])
  assert.equal(workspaceDestination('staff','coordinator',p),'/operations');
 assert.equal(workspaceDestination('staff','administrator','/operations/approvals'),'/operations/overview');
 assert.equal(workspaceDestination('staff','director','/operations/administration'),'/operations/director');
 assert.equal(workspaceDestination('client','client','/settings?section=profile'),'/settings?section=profile');
 assert.equal(workspaceDestination('driver','driver','/client/bookings'),'/assignments');
});
