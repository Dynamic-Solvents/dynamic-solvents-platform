export type DirectorReport={asOf:string;openJobs:number;activeMovements:number;assignedVehicles:number;registeredFleet:number;absentDrivers:number;completedMovements:number;evidenceGapCount:number;evidenceGaps:{movement_id:string;job_id:string;job_number:string}[];overdueCount:number;overdue:{id:string;job_number:string;committed_delivery_at:string}[];missingCommitments:number;pendingDirectorDecisions:number;partnerCommitments:{currency:string;amountMinor:string}[]};

export type DirectorTimeliness = {
 asOf:string;from:string;until:string;timeZone:string;cohortCount:number;onTime:number;late:number;unfinished:number;
 missingCommitmentHistory:number;missingCompletionEvidence:number;withoutDeliveryCommitment:number;
 items:{id:string;job_number:string;due_at:string;completed_at:string|null;outcome:string}[];
 deadlineExposure:{status:"requires_verified_rate_and_time_rules";amount:null};
};
/** Date-only report boundaries are interpreted by PostgreSQL as SAST midnight. Until is exclusive. */
export function directorReportRange(from:unknown,until:unknown,now=new Date()) {
 const today=new Date(now.getTime()+2*60*60*1000).toISOString().slice(0,10);
 const defaultUntil=new Date(Date.parse(today)+86400000).toISOString().slice(0,10);
 const defaultFrom=new Date(Date.parse(defaultUntil)-30*86400000).toISOString().slice(0,10);
 const valid=(v:unknown):v is string=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 if(from===undefined&&until===undefined)return {from:defaultFrom,until:defaultUntil};
 if(!valid(from)||!valid(until)||Date.parse(until)<=Date.parse(from)||Date.parse(until)-Date.parse(from)>366*86400000)throw new Error("Choose valid dates spanning 1 to 366 days. The end date is exclusive.");
 return {from,until};
}
