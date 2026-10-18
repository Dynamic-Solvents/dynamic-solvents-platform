import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { DRIVER_COOKIE, randomSecret, sha256, validSecret, record } from "../../../../lib/operations/driver-input";
import { driverSessionHash, privateBody, privateJson, rpcFailure } from "../../../../lib/operations/driver-http";
import { selectedExternalAccountHash, EXTERNAL_SELECTION_COOKIE } from "../../../../lib/external-access/server";
import { createSupabaseServerClient } from "../../../../lib/supabase/server";
export async function POST(request: Request) {
  let token: unknown;
  try { token=record(await privateBody(request)).token; if (!validSecret(token)) throw new Error(); }
  catch { return privateJson({ error:"Invalid access link." },400); }
  try {
    const secret=randomSecret();
    const { data,error }=await createSupabaseAdminClient().rpc("redeem_movement_access",{ p_token_hash:await sha256(token as string),p_session_hash:await sha256(secret) });
    if(error) return rpcFailure(error);
    const response=privateJson(data);
    response.cookies.set(EXTERNAL_SELECTION_COOKIE,"",{httpOnly:true,secure:new URL(request.url).protocol === "https:",sameSite:"strict",path:"/api/driver",maxAge:0});
    response.cookies.set(DRIVER_COOKIE,secret,{ httpOnly:true,secure:new URL(request.url).protocol === "https:",sameSite:"strict",path:"/api/driver",expires:new Date(data.expiresAt) });
    return response;
  } catch { return rpcFailure(null); }
}
export async function DELETE(request: Request) {
  if(request.headers.get("origin") !== new URL(request.url).origin) return privateJson({error:"Invalid request."},403);
  try {
    if (await selectedExternalAccountHash()) {
      const client = await createSupabaseServerClient();
      await client.auth.signOut();
      const response = privateJson({ ok: true });
      for (const name of [EXTERNAL_SELECTION_COOKIE, DRIVER_COOKIE])
        response.cookies.set(name, "", { path: "/api/driver", httpOnly: true, sameSite: "strict", maxAge: 0,
          secure: new URL(request.url).protocol === "https:" });
      return response;
    }
    const hash=await driverSessionHash();
    if(hash) { const {error}=await createSupabaseAdminClient().rpc("end_driver_session",{p_session_hash:hash}); if(error) return rpcFailure(error); }
    const response=privateJson({ok:true});
    response.cookies.set(DRIVER_COOKIE,"",{path:"/api/driver",httpOnly:true,sameSite:"strict",maxAge:0,secure:new URL(request.url).protocol === "https:"});
    return response;
  } catch { return rpcFailure(null); }
}
