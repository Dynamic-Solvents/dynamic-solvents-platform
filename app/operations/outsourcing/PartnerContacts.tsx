"use client";
import { FormEvent } from "react";
import styles from "../../workspace/role-pages.module.css";
export type PartnerContact={id:string;name:string;contact_name:string;contact_email:string;verified_at:string|null;active:boolean;version:number};
export function PartnerContacts({partners,role,locked,command}:{partners:PartnerContact[];role:string;locked:boolean;command:(payload:Record<string,unknown>)=>Promise<void>}) {
 function change(event:FormEvent<HTMLFormElement>,partner:PartnerContact,action:string) {
  event.preventDefault();const form=new FormData(event.currentTarget);
  void command({action,id:partner.id,version:partner.version,reason:form.get("reason"),...(action==="update_partner"?{name:form.get("name"),contactName:form.get("contactName"),email:form.get("email")}:{} )});
 }
 return <section className={styles.panel}><h2>Partner contacts</h2><p>Contacts receive scoped shipment links. They do not receive workspace accounts.</p><ul className={styles.list}>{partners.map(item=><li key={item.id+":"+item.version}>
  <strong>{item.name}</strong><small>{item.contact_name} · {item.contact_email}</small><span className={styles.status} data-state={!item.active?"blocked":item.verified_at?"verified":"pending"}>{!item.active?"Inactive":item.verified_at?"Verified contact":"Needs verification"}</span>
  {role==="administrator"&&<details style={{marginTop:16}}><summary>Manage contact</summary>
   {!item.verified_at&&item.active&&<form onSubmit={event=>{event.preventDefault();void command({action:"verify_partner",id:item.id,version:item.version});}}><fieldset disabled={locked} style={{border:0,padding:0,margin:"16px 0"}}><label><input type="checkbox" required/> I independently checked this company, contact and email.</label><div className={styles.actions}><button className={styles.secondary}>Verify contact</button></div></fieldset></form>}
   <p>Changes revoke existing appointment links and require fresh contact verification and Director approval. Resolve dispatched work first.</p>
   {item.active&&<form onSubmit={event=>change(event,item,"update_partner")}><fieldset disabled={locked} style={{border:0,padding:0,margin:0}}><label className={styles.field}>Company name<input name="name" defaultValue={item.name} required minLength={2} maxLength={160}/></label><label className={styles.field}>Contact name<input name="contactName" defaultValue={item.contact_name} required minLength={2} maxLength={160}/></label><label className={styles.field}>Contact email<input type="email" name="email" defaultValue={item.contact_email} required maxLength={254}/></label><label className={styles.field}>Reason for contact change<textarea name="reason" required minLength={3} maxLength={1000}/></label><label><input type="checkbox" required/> Revoke old links and return affected appointments for review.</label><div className={styles.actions}><button className={styles.secondary}>Save changed contact</button></div></fieldset></form>}
   <form onSubmit={event=>change(event,item,item.active?"deactivate_partner":"reactivate_partner")} style={{marginTop:24}}><fieldset disabled={locked} style={{border:0,padding:0,margin:0}}><label className={styles.field}>{item.active?"Reason for deactivation":"Reason for reactivation"}<textarea name="reason" required minLength={3} maxLength={1000}/></label><label><input type="checkbox" required/> {item.active?"Stop new appointments and revoke existing links.":"Restore this record for fresh verification. Old links remain revoked."}</label><div className={styles.actions}><button className={styles.secondary}>{item.active?"Deactivate partner":"Reactivate for verification"}</button></div></fieldset></form>
  </details>}
 </li>)}</ul>{!partners.length&&<p className={styles.empty}>No partner contacts recorded.</p>}</section>;
}
