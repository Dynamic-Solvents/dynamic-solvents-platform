import Link from "next/link";
import { ArrowRight, PageHero, SiteFooter, SiteHeader } from "../site-components";

const operatingContexts = ["Importers","Exporters","Port & depot movements","Customer deliveries","Procurement teams"];
export default function IndustriesPage(){return <><SiteHeader/><main><PageHero eyebrow="Industries" title="Freight planning shaped around your operation." body="We assess the cargo, route, timing and handling requirements behind every movement."/><section className="shell section-pad"><div className="value-grid">{operatingContexts.map((name,index)=><article key={name}><span>{String(index+1).padStart(2,"0")}</span><h3>{name}</h3><p>Transport requirements are reviewed with your team before cargo, equipment and routing are confirmed.</p></article>)}</div><Link className="text-link" href="/request-a-quote">Discuss your requirements <ArrowRight/></Link></section></main><SiteFooter/></>}
