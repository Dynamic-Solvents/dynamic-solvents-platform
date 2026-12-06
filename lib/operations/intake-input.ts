import { DomainError } from "./errors";
import { parseCreateJobInput } from "./job-input";
export function parseInstructionReview(value:unknown){
 if(!value||typeof value!=="object"||Array.isArray(value))throw new DomainError("INVALID_INPUT","Review details required.");const input=value as Record<string,unknown>;
 if(typeof input.draftId!=="string"||!/^[-0-9a-f]{36}$/i.test(input.draftId)||!Number.isSafeInteger(input.expectedVersion)||Number(input.expectedVersion)<1||typeof input.reason!=="string"||input.reason.trim().length<3||input.reason.trim().length>1000)throw new DomainError("INVALID_INPUT","Refresh the draft and record a review reason.");
 if(!["accept","reject","revision_reviewed"].includes(String(input.action)))throw new DomainError("INVALID_INPUT","Select an instruction review action.");
 if(input.action==="accept"&&input.reviewConfirmed!==true)throw new DomainError("INVALID_INPUT","Confirm the source, ambiguities, client identity, duplicates and extracted fields were reviewed.");
 return {draftId:input.draftId,expectedVersion:Number(input.expectedVersion),action:input.action,reason:input.reason.trim(),reviewConfirmed:input.reviewConfirmed===true,...(input.action==="accept"?{jobInput:parseCreateJobInput(input.jobInput)}:{})};
}
