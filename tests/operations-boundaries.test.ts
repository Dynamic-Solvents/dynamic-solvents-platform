import test from "node:test";
import assert from "node:assert/strict";
import { parseAddMovement, parseMovementAction } from "../lib/operations/movement-input";

const id = "00000000-0000-4000-8000-000000000001";
const movement = { jobId:id,expectedVersion:1,stops:[{type:"pickup",name:"Origin",address:"Synthetic origin"},{type:"delivery",name:"Destination",address:"Synthetic destination"}],handlingRequirements:["bonded","bonded"] };

test("movement intake preserves valid stops and rejects unsupported or unbounded cargo instructions", () => {
  assert.deepEqual(parseAddMovement(movement).handlingRequirements,["bonded"]);
  assert.equal(parseAddMovement({...movement,containerReference:" TEST ",serviceType:"reefer",direction:"import"}).containerReference,"TEST");
  for (const input of [null,[],{...movement,jobId:"invalid"},{...movement,expectedVersion:0},{...movement,stops:[]},{...movement,stops:Array(13).fill(movement.stops[0])},{...movement,stops:[null,movement.stops[1]]},{...movement,stops:[{...movement.stops[0],type:"unsupported"},movement.stops[1]]},{...movement,handlingRequirements:["unverified"]},{...movement,handlingRequirements:Array(9).fill("bonded")},{...movement,serviceType:"unknown"},{...movement,direction:"unknown"},{...movement,containerReference:"x".repeat(33)}]) assert.throws(()=>parseAddMovement(input));
});

test("reviewed stop commands require exactly one authorised evidence path", () => {
  const stop={movementId:id,stopId:id,expectedMovementVersion:1,expectedJobVersion:1};
  for(const action of ["mark_ready","dispatch","complete","cancel"]) assert.equal(parseMovementAction({...stop,action}).action,action);
  assert.equal(parseMovementAction({...stop,action:"readiness",code:"cargo_checked",note:"Cargo reviewed"}).documentId,null);
  assert.equal(parseMovementAction({...stop,action:"readiness",code:"bonded_docs",note:"Reviewed document",documentId:id}).documentId,id);
  assert.equal(parseMovementAction({...stop,action:"stop_arrive",reportId:id}).action,"stop_arrive");
  assert.equal(parseMovementAction({...stop,action:"stop_complete",exceptionReason:"Reviewed manager exception"}).action,"stop_complete");
  assert.equal(parseMovementAction({...stop,action:"stop_complete",reportId:id,exceptionReason:""}).action,"stop_complete");
  for(const input of [{...stop,action:"unknown"},{...stop,action:"readiness",code:"unsupported",note:"note"},{...stop,action:"readiness",code:"cargo_checked",note:""},{...stop,action:"stop_arrive"},{...stop,action:"stop_arrive",exceptionReason:"Reviewed exception"},{...stop,action:"stop_complete",reportId:id,exceptionReason:"Reviewed exception"},{...stop,action:"stop_complete",exceptionReason:"short"},{...stop,action:"complete",expectedJobVersion:0}]) assert.throws(()=>parseMovementAction(input));
});
