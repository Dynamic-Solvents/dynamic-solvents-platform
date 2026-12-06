import assert from 'node:assert/strict';import test from 'node:test';
import {clearForLogout,finishLogout} from '../public/driver/logout.mjs';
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
