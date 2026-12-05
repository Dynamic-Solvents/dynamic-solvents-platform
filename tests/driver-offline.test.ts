import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { chromium } from "@playwright/test";
import { build } from "esbuild";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { DriverWorkspace } from "../app/driver/DriverWorkspace";
import { type DriverTask } from "../app/driver/offline/queue";
import { GET as worker } from "../app/driver/offline/worker/route";

const task:DriverTask={grantId:randomUUID(),expiresAt:new Date(Date.now()+3_600_000).toISOString(),reference:"WO-2052",
  movementStatus:"dispatched",assignee:"N. Zulu",vehicle:"DS-04",instructions:"",
  operationsContact:"Synthetic operations desk",stops:[{id:randomUUID(),name:"Terminal gate",address:"Synthetic Cape Town terminal",type:"pickup"},
    {id:randomUUID(),name:"Depot",address:"Synthetic depot",type:"delivery"}],reports:[]};
const id=randomUUID();
test("offline driver UI shows stop, proof, receiver and queue without claiming delivery",()=>{
  const html=renderToStaticMarkup(createElement(DriverWorkspace,{initialTask:task,previewOffline:true}));
  assert.match(html,/No signal/);assert.match(html,/Saved on this phone/);assert.match(html,/Terminal gate/);assert.match(html,/Receiver/);
  assert.match(html,/1 report saved/);assert.doesNotMatch(html,/Delivered successfully/);
});
test("worker caches only the public shell and allowlisted assets",async()=>{
  const prior=process.env.DRIVER_WORKSPACE_ENABLED;
  try{
    delete process.env.DRIVER_WORKSPACE_ENABLED;
    assert.equal(worker().status,404);
    process.env.DRIVER_WORKSPACE_ENABLED="1";
    const r=worker();assert.equal(r.headers.get("Service-Worker-Allowed"),"/driver/task");
    const source=await r.text();
    assert.match(source,/fetch\(shell,\{credentials:'omit'/);
    assert.match(source,/request\.method!=='GET'/);
    assert.match(source,/url\.href===shell/);assert.match(source,/cache\.put\(url\.href,response\.clone\(\)\)/);
    assert.doesNotMatch(source,/caches\.(?:match|open)\(['"]\/api\//);
  }finally{if(prior===undefined)delete process.env.DRIVER_WORKSPACE_ENABLED;else process.env.DRIVER_WORKSPACE_ENABLED=prior;}
});

const executable=process.env.WP5_CHROMIUM||chromium.executablePath();
test("real IndexedDB reload retains an unsent proof; a matching receipt clears the one original ID",{skip:!existsSync(executable)},async()=>{
  const source=fileURLToPath(new URL("../app/driver/offline/queue.ts",import.meta.url));
  const js=await build({stdin:{contents:`import * as q from ${JSON.stringify(source)}; globalThis.driverQueue=q;`,
    resolveDir:process.cwd()},bundle:true,platform:"browser",write:false});
  const browser=await chromium.launch({executablePath:executable,args:["--no-sandbox"]});
  try{
    const ctx=await browser.newContext();
    const page=await ctx.newPage();
    let attempts=0,acceptable=false,matching=false;
    await page.route("https://driver-fixture.test/**",async(route)=>{
      if(route.request().url().endsWith("/api/driver/reports")){
        const body=route.request().postDataJSON() as {report:{id:string;grantId:string};proof:{mime:string;base64:string}};
        assert.equal(body.report.id,id);assert.equal(body.report.grantId,task.grantId);assert.equal(body.proof.mime,"image/jpeg");
        assert.equal(body.proof.base64,"/9j/2Q==");
        attempts++;
        return route.fulfill({status:acceptable?200:503,json:acceptable?{received:true,id:matching?id:"bad-receipt"}:{error:"mock offline"}});
      }
      return route.fulfill({status:200,contentType:"text/html",body:"<!doctype html><title>Synthetic driver queue test</title>"});
    });
    await page.goto("https://driver-fixture.test/");
    await page.addScriptTag({content:js.outputFiles[0].text});
    await page.evaluate(async({task,id})=>{
      const mod=(globalThis as unknown as {driverQueue:typeof import("../app/driver/offline/queue")}).driverQueue;
      const q=await mod.openDriverQueue();
      await q.cacheTask(task);
      await q.add({id,grantId:task.grantId,kind:"completion",occurredAt:new Date().toISOString(),note:"Synthetic receiver",
        proof:{mime:"image/jpeg",bytes:new Uint8Array([255,216,255,217]).buffer}});
      const failed=await mod.syncDriverReports(q,task);
      if(!failed.blocked||failed.sent)throw new Error("Failed transport must preserve proof");
      q.close();
    },{task,id});
    await page.reload();await page.addScriptTag({content:js.outputFiles[0].text});
    const check=async()=>page.evaluate(async({grant,id})=>{
      const mod=(globalThis as unknown as {driverQueue:typeof import("../app/driver/offline/queue")}).driverQueue;
      const q=await mod.openDriverQueue();
      try{
        const restored=await q.readTask();
        if(!restored||restored.grantId!==grant)throw new Error("Task missing after reload");
        const before=(await q.get(grant)).map(r=>r.id);
        if(before.length&&before[0]!==id)throw new Error("Item ID changed");
        if((await q.get("not-this-grant")).length)throw new Error("Entry visible on a different grant");
        const sent=await mod.syncDriverReports(q,restored);
        return {before,after:(await q.get(grant)).length,sent:sent.sent,blocked:sent.blocked};
      }finally{q.close();}
    },{grant:task.grantId,id});
    acceptable=true;
    assert.deepEqual(await check(),{before:[id],after:1,sent:0,blocked:true});
    matching=true;
    assert.deepEqual(await check(),{before:[id],after:0,sent:1,blocked:false});
    assert.deepEqual(await check(),{before:[],after:0,sent:0,blocked:false});
    assert.equal(attempts,3);
  }finally{await browser.close();}
});


test("driver redeems the issued link, saves proof offline, reloads offline, and sends once on reconnect",{skip:!existsSync(executable)},async()=>{
  const prior=process.env.DRIVER_WORKSPACE_ENABLED;
  process.env.DRIVER_WORKSPACE_ENABLED="1";
  const response=worker(),script=await response.text();
  if(prior===undefined)delete process.env.DRIVER_WORKSPACE_ENABLED;else process.env.DRIVER_WORKSPACE_ENABLED=prior;
  const workspace=fileURLToPath(new URL("../app/driver/DriverWorkspace.tsx",import.meta.url));
  const bundle=await build({stdin:{contents:`
    import {createElement} from "react";
    import {createRoot} from "react-dom/client";
    import {DriverWorkspace} from ${JSON.stringify(workspace)};
    createRoot(document.getElementById("root")).render(createElement(DriverWorkspace));`,resolveDir:process.cwd()},
    define:{"process.env.NODE_ENV":'"production"'},bundle:true,write:false});
  let redemptions=0,sent=0;
  let reportId="";
  const token="a".repeat(64), sessionCookie="wp5-driver-session=fixture";
  const server=createServer(async(request,res)=>{
    // Production: /driver redirects to /driver/, which the legacy static app in public/driver serves.
    if(request.url==="/driver"){res.writeHead(307,{location:"/driver/"});res.end();return;}
    if(request.url==="/driver/"){res.writeHead(200,{"content-type":"text/html"});res.end("<!doctype html><title>Legacy driver app</title>");return;}
    if(request.url==="/driver/"+token){res.writeHead(303,{location:"/driver/task#access="+token});res.end();return;}
    if(request.url==="/driver/offline/worker"){
      res.writeHead(200,Object.fromEntries(response.headers));res.end(script);return;
    }
    if(request.url==="/driver/task"){
      res.writeHead(200,{"content-type":"text/html","cache-control":"no-store"});
      res.end('<!doctype html><div id="root"></div><script defer src="/assets/demo-driver.js"></script>');return;
    }
    if(request.url==="/assets/demo-driver.js"){
      res.writeHead(200,{"content-type":"application/javascript"});res.end(bundle.outputFiles[0].text);return;
    }
    const headers={"content-type":"application/json","cache-control":"private, no-store"};
    if(request.url==="/api/driver/session"&&request.method==="POST"){
      let body="";for await(const c of request)body+=c;
      if(JSON.parse(body).token!==token||redemptions++){res.writeHead(403,headers);res.end("{}");return;}
      res.writeHead(200,{...headers,"set-cookie":sessionCookie+"; Path=/api/driver; SameSite=Strict; HttpOnly"});res.end("{}");return;
    }
    if(!request.headers.cookie?.includes(sessionCookie)){res.writeHead(403,headers);res.end("{}");return;}
    if(request.url==="/api/driver/task"){res.writeHead(200,headers);res.end(JSON.stringify(task));return;}
    if(request.url==="/api/driver/reports"&&request.method==="POST"){
      let body="";for await(const c of request)body+=c;
      const r=JSON.parse(body);
      if(r.report?.grantId!==task.grantId||r.report?.kind!=="completion"||r.proof?.base64!=="/9j/2Q=="||
        !r.report?.note?.includes("Synthetic receiver")||typeof r.report?.id!=="string"){
        res.writeHead(400,headers);res.end("{}");return;
      }
      sent++;reportId=r.report.id;
      res.writeHead(200,headers);res.end(JSON.stringify({id:reportId,received:true}));return;
    }
    res.writeHead(404,headers);res.end("{}");
  });
  await new Promise<void>((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
  try{
    const origin=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const browser=await chromium.launch({executablePath:executable,args:["--no-sandbox"]});
    try{
      const ctx=await browser.newContext();
      const page=await ctx.newPage();
      page.setDefaultTimeout(8_000);
      await page.goto(origin+"/driver/"+token);
      assert.equal(new URL(page.url()).pathname,"/driver/task");
      await page.getByText("Collect, then deliver.").waitFor();
      assert.equal(new URL(page.url()).hash,"");
      assert.equal(redemptions,1);
      await page.waitForFunction(async()=>{
        const c=await caches.open("ds-driver-shell-v1");
        return Boolean(await c.match("/driver/task")&&await c.match("/assets/demo-driver.js")&&navigator.serviceWorker.controller);
      });
      assert.equal(await page.evaluate(async()=>Boolean(await caches.match("/api/driver/task"))),false);
      await ctx.setOffline(true);
      await page.getByLabel("Delivery note or photo").setInputFiles({name:"synthetic.jpg",mimeType:"image/jpeg",buffer:Buffer.from([255,216,255,217])});
      await page.getByLabel("Receiver’s name").fill("Synthetic receiver");
      await page.getByRole("button",{name:"Save proof · Delivered"}).click();
      await page.getByText("1 report saved on this phone.").waitFor();
      assert.equal(sent,0);
      await page.reload();
      await page.getByText("Collect, then deliver.").waitFor();
      await page.getByText("1 report saved on this phone.").waitFor();
      assert.equal(await page.evaluate(async()=>{try{await fetch("/api/driver/task");return true;}catch{return false;}}),false);
      await ctx.setOffline(false);
      await page.getByText("0 reports saved on this phone.").waitFor();
      assert.equal(sent,1);assert.match(reportId,/^[a-f0-9-]{36}$/);assert.equal(redemptions,1);
      await page.reload();
      await page.getByText("0 reports saved on this phone.").waitFor();
      assert.equal(sent,1);
    }finally{await browser.close();}
  }finally{await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
});
