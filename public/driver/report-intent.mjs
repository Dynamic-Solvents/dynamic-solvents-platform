/** A URL may preselect a report, but can never submit it or select an unassigned stop. */
export function reportIntent(query,task){
 const params=new URLSearchParams(query),kind=params.get("action"),stop=params.get("stop");
 if(params.get("assignment")&&params.get("assignment")!==task.grantId)return null;
 if(stop&&!task.stops.some(item=>item.id===stop))return null;
 if(!["acknowledge","arrived","problem","completion"].includes(kind))return null;
 return {kind,stopId:stop&&task.stops.some(item=>item.id===stop)?stop:null};
}
