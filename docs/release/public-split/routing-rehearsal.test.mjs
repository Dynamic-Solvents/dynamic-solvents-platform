import assert from "node:assert/strict";
import test from "node:test";

// In-memory route contract only. No real hosts, credentials, runtime entrypoints, or network.
const MARKETING = "https://marketing.example.invalid";
const PORTAL = "https://portal.example.invalid";
const pages = new Set([
  "/", "/about", "/services", "/industries", "/careers", "/contact", "/request-a-quote",
  "/faqs", "/resources", "/safety-compliance", "/company-profile",
  ...["privacy","terms","popia","cookies","accessibility","paia"].map(page => "/legal/" + page),
]);
const api = new Map([
  ["POST /api/enquiries", "enquiry"],
  ["GET /api/careers/vacancies", "vacancies"],
  ["POST /api/careers/applications", "application"],
]);
const assets = /^(?:\/_next\/static\/|\/media\/v2\/)[a-zA-Z0-9_./-]+$/;
const vacancy = /^\/careers\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const plainAsset = new Set(["/favicon.ico","/robots.txt","/sitemap.xml","/dynamic-solvents-logo.webp","/dynamic-solvents-letterhead.pdf"]);

function rehearsal() {
  let marketing = "board-d";
  let portalReads = 0;
  const receipts = new Map();
  const calls = [];
  return {
    rollbackPublic() { marketing = "previous"; },
    readPortal() { return { version:"portal-pinned", reads:portalReads, cron:"portal-only" }; },
    receipts, calls,
    async fetch(request) {
      const u = new URL(request.url);
      const isRead = request.method === "GET" || request.method === "HEAD";
      if (u.origin === PORTAL && u.pathname === "/staff/today" && request.method === "GET") {
        portalReads++;
        return Response.json({ version:"portal-pinned" });
      }
      if (u.origin !== MARKETING || u.pathname.includes("%") || u.pathname.includes("//"))
        return new Response(null, {status:404});
      if (u.pathname === "/login" && isRead) return Response.redirect(PORTAL + "/login", 307);
      const intake = api.get(request.method + " " + u.pathname);
      if (intake) {
        // Represent a separate service contract. No portal cookies/authorization forwarded;
        // don't accept form posts from outside the known marketing origin.
        if (!isRead && request.headers.get("origin") !== MARKETING) return new Response(null, {status:403});
        calls.push({ target:"intake-sink", kind:intake });
        if (isRead) return Response.json({ vacancies:[] });
        const { id } = await request.json(); // tiny synthetic payload, not the production form API
        if (!receipts.has(id)) receipts.set(id, intake);
        return Response.json({ id, stored:true },{status:201});
      }
      if (isRead && (pages.has(u.pathname) || plainAsset.has(u.pathname) || assets.test(u.pathname) ||
        vacancy.test(u.pathname))) {
        calls.push({ target:"marketing-render", version:marketing, path:u.pathname });
        return new Response(request.method === "HEAD" ? null : marketing);
      }
      return new Response(null,{status:404});
    },
  };
}

test("marketing renderer is limited to reviewed public reads and a fixed portal sign-in link", async () => {
  const app = rehearsal();
  for (const path of [...pages,"/_next/static/test.css","/media/v2/home/test.webp","/careers/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"]) {
    const response = await app.fetch(new Request(MARKETING+path));
    assert.equal(response.status,200,path);
  }
  const r=await app.fetch(new Request(MARKETING+"/login?next=/untrusted"));
  assert.equal(r.status,307);
  assert.equal(r.headers.get("location"),PORTAL+"/login");
  for (const [method,path] of [
    ["GET","/staff/today"], ["GET","/operations"], ["GET","/portal"], ["GET","/driver/task"],
    ["GET","/auth/confirm"], ["GET","/api/client"], ["GET","/api/staff/access"],
    ["GET","/api/careers/admin"], ["POST","/api/careers/vacancies"], ["POST","/quote"],
  ]) {
    const n=app.calls.length;
    assert.equal((await app.fetch(new Request(MARKETING+path,{method}))).status,404,path);
    assert.equal(app.calls.length,n);
  }
  assert.equal(app.readPortal().reads,0);
});

test("rolling back the public version keeps committed intake and portal routing unchanged", async () => {
  const app = rehearsal();
  const request = (path,id,origin=MARKETING) => new Request(MARKETING+path,
    {method:"POST",headers:{origin,cookie:"ignored-portal-cookie",authorization:"ignored-portal-authorization"},
      body:JSON.stringify({id})});
  assert.equal(await (await app.fetch(new Request(MARKETING+"/"))).text(),"board-d");
  assert.equal((await app.fetch(request("/api/enquiries","trial-contact"))).status,201);
  assert.equal((await app.fetch(request("/api/careers/applications","trial-application"))).status,201);
  assert.equal((await app.fetch(request("/api/enquiries","not-stored",PORTAL))).status,403);
  assert.equal((await app.fetch(new Request(PORTAL+"/staff/today"))).status,200);
  app.rollbackPublic();
  assert.equal(await (await app.fetch(new Request(MARKETING+"/"))).text(),"previous");
  assert.equal((await app.fetch(new Request(PORTAL+"/staff/today"))).status,200);
  await app.fetch(request("/api/enquiries","trial-contact"));
  assert.deepEqual([...app.receipts],[["trial-contact","enquiry"],["trial-application","application"]]);
  assert.deepEqual(app.readPortal(),{version:"portal-pinned",reads:2,cron:"portal-only"});
  assert.deepEqual(app.calls.filter(c=>c.target==="intake-sink").map(c=>Object.keys(c)),[
    ["target","kind"],["target","kind"],["target","kind"],
  ]);
});
