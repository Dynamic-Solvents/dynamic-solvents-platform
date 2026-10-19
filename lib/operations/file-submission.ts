export type FileSubmission={version:1;key:string;jobId:string;sha:string;name:string;size:number;mime:string;createdAt:number};
export function fileSubmission(raw:string|null,next:Omit<FileSubmission,"version"|"key"|"createdAt">,now=Date.now()):FileSubmission{
 if(raw){let prior:FileSubmission;try{prior=JSON.parse(raw);if(prior.version!==1||!/^[-a-f0-9]{36}$/i.test(prior.key)||!Number.isFinite(prior.createdAt)||prior.createdAt>now||now-prior.createdAt>86400000||Object.entries(next).some(([key,value])=>prior[key as keyof FileSubmission]!==value))throw new Error();}catch{throw new Error("An earlier upload is unconfirmed. Select its original file and shipment, or review the current documents before discarding that upload.");}return prior;}
 return {version:1,key:crypto.randomUUID(),...next,createdAt:now};
}
