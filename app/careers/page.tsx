import { Picture } from "../site-image";
import { media } from "../ds/marketing/media";
import { PageTemplate } from "../ds/marketing/PageTemplate";
import Link from "next/link";
import { ArrowRight, PageHero, SiteFooter, SiteHeader } from "../site-components";
import { careersAdmin } from "../../lib/careers/server";

export const dynamic = "force-dynamic";
export default async function CareersPage() {
  let vacancies: { id: string; title: string; location: string; employment_type: string; closing_date: string | null }[] = [];
  let unavailable = false;
  try {
    const result = await careersAdmin().from("published_career_vacancies").select("id,title,location,employment_type,closing_date").order("published_at", { ascending: false });
    if (result.error) throw result.error;
    vacancies = result.data ?? [];
  } catch { unavailable = true; }
  return <PageTemplate><SiteHeader/><main className="ip-careers-page"><PageHero crumb={["Careers"]} asset={media["CAR-01"]} mobile={media["CAR-01-portrait"]} eyebrow="Careers" title="Move Southern Africa with us." body="We value safety-minded, accountable people who understand that every handover matters." action={false}/><section className="ip-split ip-careers"><div className="ip-split-photo" data-reveal="left"><Picture asset={media["CAR-02"]} /></div><div className="ip-white-card" data-reveal="right"><span className="eyebrow">Careers at Dynamic Solvents</span>{unavailable ? <><h2>Vacancies are temporarily unavailable.</h2><p>Please try again shortly.</p></> : vacancies.length === 0 ? <><h2>No public vacancies are listed <em>right now.</em></h2><p>Check back for future opportunities.</p><Link className="button button-primary" href="/contact">Contact the team <ArrowRight/></Link></> : <><h2>Current opportunities</h2><div className="career-list">{vacancies.map((vacancy) => <article key={vacancy.id}><p>{vacancy.location} · {vacancy.employment_type}</p><h3>{vacancy.title}</h3>{vacancy.closing_date && <p>Applications close {vacancy.closing_date}</p>}<Link className="text-link" href={`/careers/${vacancy.id}`}>View vacancy <ArrowRight/></Link></article>)}</div></>}</div></section></main><SiteFooter/></PageTemplate>;
}
