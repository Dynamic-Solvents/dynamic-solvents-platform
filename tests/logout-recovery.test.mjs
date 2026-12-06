import assert from 'node:assert/strict';import test from 'node:test';
import {clearForLogout,finishLogout} from '../public/driver/logout.mjs';
import {clearSessionDrafts,signOutAndLeave,unsentReportCount} from '../app/workspace/sign-out.ts';
test('logout marks tabs before clearing and never clears its recovery marker before both sessions end',async()=>{
 const calls=[],storage={setItem:(k,v)=>calls.push([k,v]),removeItem:k=>calls.push(['remove',k])};
 await clearForLogout({storage,clear:async()=>{calls.push(['clear']);}});
 assert.deepEqual(calls.slice(0,2),[['ds-driver-logout','1'],['clear']]);
 await assert.rejects(finishLogout({storage,request:async()=>{throw new TypeError('offline');}}),/offline/);
 assert.equal(calls.some(c=>c[0]==='remove'),false);
 await finishLogout({storage,request:async(url)=>{calls.push([url]);return {ok:true};}});
 assert.deepEqual(calls.slice(-3),[['/api/driver/session'],['/api/auth/logout'],['remove','ds-driver-logout']]);
});
test('failed clearing or driver session stops the flow before account logout',async()=>{
 await assert.rejects(clearForLogout({storage:{setItem(){}},clear:async()=>{throw new Error('storage failed');}}),/storage failed/);
 let requests=0;await assert.rejects(finishLogout({storage:{removeItem(){throw new Error('must retain marker');}},request:async()=>{requests++;return{ok:false};}}),/Reconnect/);assert.equal(requests,1);
});

function memorySession(keys){const map=new Map(keys.map(k=>[k,'x']));return {map,get length(){return map.size;},key:i=>[...map.keys()][i]??null,removeItem:k=>map.delete(k)};}
test('workspace sign-out runs the old clean-up in order, then leaves for the home page',async()=>{
 const calls=[],session=memorySession(['ds-submission:a','dynamic-solvents-client-request:b','ds-invite:c','ds-driver-sidebar','other']);
 await signOutAndLeave({session,clear:async()=>{calls.push('clear');},finish:async()=>{calls.push(['finish',[...session.map.keys()]]);},go:url=>calls.push(['go',url])});
 assert.deepEqual(calls,['clear',['finish',['ds-driver-sidebar','other']],['go','/']]);
});
test('workspace sign-out stays put when either session cannot be ended',async()=>{
 const calls=[];
 await assert.rejects(signOutAndLeave({session:memorySession([]),clear:async()=>{},finish:async()=>{throw new Error('Local data is cleared. Reconnect to finish signing out.');},go:url=>calls.push(url)}),/Reconnect/);
 assert.deepEqual(calls,[]);
});
test('unsent driver reports are counted before the device is cleared',async()=>{
 assert.equal(await unsentReportCount(async()=>[{state:'synced'},{state:'pending'},{state:'failed'}]),2);
 const session=memorySession(['ds-invite:x']);clearSessionDrafts(session);assert.equal(session.length,0);
});
