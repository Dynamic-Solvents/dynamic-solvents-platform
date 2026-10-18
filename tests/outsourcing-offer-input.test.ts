import assert from "node:assert/strict";
import test from "node:test";
import { parseOfferCommand,parsePartnerResponse } from "../lib/operations/outsourcing-offer-input";
const id="10000000-0000-4000-8000-000000000001";
test("offer commands require exact revisions, versions and zone-aware expiries",()=>{
 assert.equal(parseOfferCommand({action:"queue_offer",id,revision:2,expiresAt:"2026-10-20T09:00:00+02:00"}).expiresAt,"2026-10-20T07:00:00.000Z");
 for(const value of [{action:"queue_offer",id,expiresAt:"2026-10-20T09:00:00+02:00"},{action:"queue_offer",id,revision:2,expiresAt:"2026-10-20T09:00:00"},{action:"issue_execution",id,expectedVersion:0,expiresAt:"2026-10-20T09:00:00Z"}])assert.throws(()=>parseOfferCommand(value));
});
test("partner responses bind the displayed offer and require explicit acceptance consent",()=>{
 const input={offerId:id,decision:"accepted",name:"Test Contact",note:"",acceptTerms:true};
 assert.equal(parsePartnerResponse(input).offerId,id);
 for(const override of [{offerId:""},{acceptTerms:false},{name:"x"},{decision:"dispatch"}])assert.throws(()=>parsePartnerResponse({...input,...override}));
 assert.equal(parsePartnerResponse({...input,decision:"declined",acceptTerms:false}).decision,"declined");
});
