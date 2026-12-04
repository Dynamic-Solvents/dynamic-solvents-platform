import { Picture } from "../site-image";
import { media } from "../ds/marketing/media";
import { PageTemplate } from "../ds/marketing/PageTemplate";
import Link from "next/link";
import { ArrowRight, PageHero, SiteFooter, SiteHeader } from "../site-components";

const photos = [media["IND-02"], media["IND-03"], media["IND-04"], media["IND-05"], media["IND-06"]] as const;
const operatingContexts = ["Importers","Exporters","Port & depot movements","Customer deliveries","Procurement teams"];
export default function IndustriesPage(){return <PageTemplate><SiteHeader/><main><PageHero asset={media["IND-01"]} mobile={media["IND-01-portrait"]} eyebrow="Industries" title="Freight planning shaped around your operation." body="We assess the cargo, route, timing and handling requirements behind every movement."/><section className="shell section-pad"><div className="value-grid">{operatingContexts.map((name,index)=><article key={name}><div className="td-card-photo"><Picture asset={photos[index]} /></div><span>{String(index+1).padStart(2,"0")}</span><h3>{name}</h3><p>Transport requirements are reviewed with your team before cargo, equipment and routing are confirmed.</p></article>)}</div><Link className="text-link" href="/request-a-quote">Discuss your requirements <ArrowRight/></Link></section></main><SiteFooter/></PageTemplate>}
