export type StoredCommand={version:1;userId:string;organizationId:string;scope:string;endpoint:string;method:string;key:string;body:string;createdAt:number};
export function recoveryStorageKey(userId:string,organizationId:string,scope:string){return `ds-submission:${userId}:${organizationId}:${encodeURIComponent(scope)}`;}
export function restoreCommand(raw:string|null,expected:{userId:string;organizationId:string;scope:string;endpoint:string;method:string},now=Date.now()):StoredCommand|null{
 if(!raw)return null;
 try{const value=JSON.parse(raw) as StoredCommand;if(value.version!==1||Object.entries(expected).some(([key,field])=>value[key as keyof StoredCommand]!==field)||!/^[-0-9a-f]{36}$/i.test(value.key)||typeof value.body!=="string"||value.body.length>65536||!Number.isFinite(value.createdAt)||value.createdAt>now||now-value.createdAt>86400000||!(value.endpoint.startsWith("/api/operations/")||["/api/staff/access","/api/staff/invitations"].includes(value.endpoint)))throw new Error();JSON.parse(value.body);return value;}catch{throw new Error("Stored submission could not be safely restored. Review the current record before discarding it.");}
}

export function confirmedCommandResult(value:unknown):boolean{
 if(!value||typeof value!=="object"||Array.isArray(value))return false;
 const result=value as Record<string,unknown>;if(typeof result.replayed!=="boolean")return false;
 const ids=[result.id,...["job","request","organization","invitation"].map(key=>{const child=result[key];return child&&typeof child==="object"&&"id" in child?child.id:null;})];
 return ids.some(id=>typeof id==="string"&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id));
}
