import { media } from "../../ds/marketing/media";
import { PageTemplate } from "../../ds/marketing/PageTemplate";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHero, SiteFooter, SiteHeader } from "../../site-components";
import { careersAdmin } from "../../../lib/careers/server";
import { CareerApplicationForm } from "./CareerApplicationForm";

export const dynamic = "force-dynamic";
export default async function VacancyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: vacancy } = await careersAdmin().from("published_career_vacancies").select("id,title,location,employment_type,description,requirements,closing_date").eq("id", id).maybeSingle();
  return <PageTemplate><SiteHeader/><main><PageHero asset={media["CAR-01"]} mobile={media["CAR-01-portrait"]} eyebrow="Careers" title={vacancy?.title ?? "This vacancy has closed."} body={vacancy ? `${vacancy.location} · ${vacancy.employment_type}` : "Applications are no longer being accepted."} action={false}/><section className="shell section-pad career-detail">{vacancy ? <><div><h2>About the role</h2><p className="preserve-lines">{vacancy.description}</p><h2>Requirements</h2><p className="preserve-lines">{vacancy.requirements}</p>{vacancy.closing_date && <p>Applications close {vacancy.closing_date}.</p>}</div><CareerApplicationForm vacancyId={vacancy.id}/></> : <p><Link href="/careers">See current vacancies</Link></p>}</section></main><SiteFooter/></PageTemplate>;
}
