import { DRIVER_TASK_PATH, validSecret } from "../../../lib/operations/driver-input";

export async function GET(_request:Request,context:{params:Promise<{token:string}>}){
  const {token}=await context.params;
  const headers={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow"};
  if(process.env.DRIVER_WORKSPACE_ENABLED!=="1") return new Response("Not found",{status:404,headers});
  // The legacy static driver app in public/driver owns /driver/, so the new page
  // lives at /driver/task. The browser fragment is not sent in the shell request, not cached, and
  // removed before redemption by the client. Never embed a token in HTML.
  return new Response(null,{status:303,headers:{...headers,Location:validSecret(token)?`${DRIVER_TASK_PATH}#access=${token}`:`${DRIVER_TASK_PATH}#invalid`}});
}
