/** Stable per-command secret; only its hash is stored, and it cannot collide with partner link purposes. */
export async function assignmentToken(secret:string|undefined,organizationId:string,userId:string,keyId:string){
 if(!/^[a-f0-9]{64}$/.test(secret??"")||[organizationId,userId,keyId].some(value=>!/^[-0-9a-f]{36}$/i.test(value)))throw new Error("Assignment link signing configuration is unavailable.");
 const bytes=Uint8Array.from(secret!.match(/../g)!,pair=>Number.parseInt(pair,16)),key=await crypto.subtle.importKey("raw",bytes,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const result=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(`ds-driver-assignment:v1:${organizationId.toLowerCase()}:${userId.toLowerCase()}:${keyId.toLowerCase()}`));
 return Array.from(new Uint8Array(result),byte=>byte.toString(16).padStart(2,"0")).join("");
}
