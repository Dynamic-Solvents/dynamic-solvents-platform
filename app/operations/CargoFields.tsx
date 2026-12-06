"use client";
import { useRef,useState } from "react";
import { CARGO_UNITS,type CargoItem } from "../../lib/operations/cargo";
import styles from "./operations.module.css";
export function CargoFields({items=[]}:{items?:readonly CargoItem[]}){
 const [rows,setRows]=useState(items.length?items.map((_,index)=>index):[0]);const next=useRef(Math.max(1,items.length));
 return <fieldset className={styles.wideField}><legend>Cargo items and quantities</legend>{rows.map((id,index)=><div key={id} style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,160px),1fr))",gap:12,marginBottom:16}}><label>Item {index+1}<input name="cargoName" defaultValue={items[id]?.name} required maxLength={160}/></label><label>Quantity<input name="cargoQuantity" defaultValue={items[id]?.quantity} type="number" min="0.001" max="1000000000" step="0.001" required/></label><label>Unit<select name="cargoUnit" defaultValue={items[id]?.unit??"packages"}>{CARGO_UNITS.map(unit=><option key={unit} value={unit}>{unit}</option>)}</select></label><label>UN number (if applicable)<input name="cargoUnNumber" defaultValue={items[id]?.unNumber} maxLength={6} pattern="[Uu][Nn][0-9]{4}" placeholder="UN1993"/></label>{rows.length>1&&<button type="button" onClick={()=>setRows(previous=>previous.filter(row=>row!==id))}>Remove item {index+1}</button>}</div>)}<button type="button" disabled={rows.length>=50} onClick={()=>{const id=next.current++;setRows(previous=>[...previous,id]);}}>Add cargo item</button></fieldset>;
}
export function cargoFieldsValue(form:FormData){return form.getAll("cargoName").map((name,index)=>({name,quantity:Number(form.getAll("cargoQuantity")[index]),unit:form.getAll("cargoUnit")[index],unNumber:form.getAll("cargoUnNumber")[index]}));}
