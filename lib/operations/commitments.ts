/** Recorded accepted appointments, kept separate from client invoices and payments. */
export function partnerCommitments(offers:{snapshot:unknown}[]){
 const totals=new Map<string,number>();let invalid=0;
 for(const offer of offers){const snapshot=offer.snapshot as {amountMinor?:unknown;currency?:unknown}|null;const amount=snapshot?.amountMinor,currency=snapshot?.currency;
  if(!Number.isSafeInteger(amount)||Number(amount)<=0||typeof currency!=="string"||!Intl.supportedValuesOf("currency").includes(currency)){invalid++;continue;}
  const total=(totals.get(currency)??0)+Number(amount);if(!Number.isSafeInteger(total)){invalid++;continue;}totals.set(currency,total);
 }
 return {totals:[...totals].map(([currency,amountMinor])=>({currency,amountMinor})),invalid};
}
