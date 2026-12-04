import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readLimitedJson } from "../enquiries/read-limited-json";
import { DRIVER_COOKIE, sha256, validSecret } from "./driver-input";
import { selectedExternalAccountHash } from "../external-access/server";
export function privateJson(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "cache-control": "private, no-store", "referrer-policy": "no-referrer", "x-content-type-options": "nosniff" } });
}
export async function driverSessionHash() {
  const account = await selectedExternalAccountHash();
  if (account) return account;
  const value = (await cookies()).get(DRIVER_COOKIE)?.value;
  return validSecret(value) ? sha256(value) : null;
}
export async function privateBody(request: Request, max = 16384) {
  if (request.headers.get("origin") !== new URL(request.url).origin) throw new Error("Invalid request origin.");
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new Error("JSON request required.");
  const result = await readLimitedJson(request,max);
  if (!result.ok) throw new Error(result.reason === "too_large" ? "Request exceeds the upload limit." : "Invalid request.");
  return result.value;
}
export function rpcFailure(error: { code?: string; message?:string } | null) {
  if (error?.code === "42501") return privateJson({ error: "Task access expired or changed. Contact operations for a new link. Pending reports remain on this device." },403);
  const explanations:Record<string,string>={
    "Driver unavailable":"This driver is on leave during the assignment period. Choose another driver or correct the leave dates.",
    "Driver or vehicle already assigned":"This driver or vehicle has another active assignment. Finish or revoke that assignment first.",
    "Evidence must pass scanning first":"The proof must pass its security scan before verification.",
    "Verified reefer check required":"Review and verify the reefer temperature check before verifying completion.",
    "Active driver required":"Select an active internal driver.",
  };
  if(error?.message && explanations[error.message])return privateJson({error:explanations[error.message]},409);
  if (["23505","23514","40001"].includes(error?.code ?? "")) return privateJson({ error: "The record changed or the action is not allowed. Contact operations or reload." },409);
  return privateJson({ error: "Service unavailable. Your pending submissions can be retried." },503);
}
