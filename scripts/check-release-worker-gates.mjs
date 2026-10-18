// Deno-only, no server ports or real email/database requests. Imports the real worker entry points.
const originalServe=Deno.serve,originalFetch=globalThis.fetch;
try{
 globalThis.fetch=()=>{throw new Error("Unauthenticated workers must not fetch external services.");};
 for(const name of ["process-outsourcing-notifications","process-workspace-updates"]){
  let handler;Deno.serve=(callback)=>{handler=callback;return {};};
  await import(`../supabase/functions/${name}/index.js`);
  if(typeof handler!=="function")throw new Error("Worker did not register its handler.");
  const get=await handler(new Request("https://worker.invalid/",{method:"GET"}));
  const post=await handler(new Request("https://worker.invalid/",{method:"POST",headers:{"x-worker-secret":"invalid"}}));
  if(get.status!==405||post.status!==401)throw new Error(`${name}: invocation gate failed`);
  console.log(`${name}: method and unauthenticated gates passed without external requests`);
 }
}finally{Deno.serve=originalServe;globalThis.fetch=originalFetch;}
