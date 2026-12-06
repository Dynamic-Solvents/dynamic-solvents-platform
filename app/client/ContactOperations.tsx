import {EnvelopeSimple,Phone} from "@phosphor-icons/react/ssr";
import {companyContact} from "../company-facts";
import styles from "./client-finish.module.css";
/** Contact details are the same verified business facts published by the main site. */
export function ContactOperations({reference}:{reference?:string}){
 const facts=companyContact;
 const href=facts.emailHref.split("?")[0]+"?subject="+encodeURIComponent(reference?`Shipment support: ${reference}`:"Shipment support");
 return <section aria-label="Contact operations"><h3>Need help with this shipment?</h3><p>Contact Dynamic Solvents operations{reference?` and quote ${reference}`:" about your booking or shipment"}.</p><div className={styles.actions}><a className={styles.secondary} href={href}><EnvelopeSimple size={18} aria-hidden="true"/>Email operations</a><a className={styles.secondary} href={facts.telephoneHref}><Phone size={18} aria-hidden="true"/>{facts.telephone}</a></div></section>;
}
