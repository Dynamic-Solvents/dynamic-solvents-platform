import Link from "next/link";
import { ArrowRight, Briefcase } from "@phosphor-icons/react/ssr";
import { careersAdmin } from "../../lib/careers/server";
import { PublicPage } from "../public-site/PublicPage";
import { RecipeSection } from "../public-site/Sections";
import { pageData, publicMetadata, type ContentSection } from "../public-site/content";

export const dynamic = "force-dynamic";
export const metadata = publicMetadata("careers");

type Vacancy = { id: string; title: string; location: string; employment_type: string; closing_date: string | null };

function Opportunities({ section, page, vacancies, unavailable }: { section: ContentSection; page: ReturnType<typeof pageData>; vacancies: Vacancy[]; unavailable: boolean }) {
  return <RecipeSection section={section} page={page}>
    {unavailable ? <div className="ps-career-empty"><h3>Vacancies are temporarily unavailable.</h3><p>Please try again shortly.</p></div>
      : vacancies.length === 0 ? <div className="ps-career-empty"><span className="ps-career-case" aria-hidden="true"><Briefcase size={56} weight="regular" /></span><div><h3>No public vacancies are listed right now.</h3><p>Check back for future opportunities.</p><Link className="ps-button ps-button-primary" href="/contact">Contact the team <ArrowRight aria-hidden="true" /></Link></div></div>
      : <div className="ps-career-list">{vacancies.map((vacancy) => <article key={vacancy.id}>
        <p>{[vacancy.location, vacancy.employment_type].filter(Boolean).join(" · ")}</p><h3>{vacancy.title}</h3>
        {vacancy.closing_date && <p>Applications close {vacancy.closing_date}</p>}
        <Link className="ps-action" href={`/careers/${vacancy.id}`}>View vacancy <ArrowRight aria-hidden="true" /></Link>
      </article>)}</div>}
  </RecipeSection>;
}

export default async function CareersPage() {
  let vacancies: Vacancy[] = [];
  let unavailable = false;
  try {
    const result = await careersAdmin().from("published_career_vacancies").select("id,title,location,employment_type,closing_date").order("published_at", { ascending: false });
    if (result.error) throw result.error;
    vacancies = result.data ?? [];
  } catch { unavailable = true; }

  const page = pageData("careers");
  const section = page.sections.find((entry) => entry.id === "opportunities")!;
  return <PublicPage page={page} overrides={{ opportunities: <Opportunities section={section} page={page} vacancies={vacancies} unavailable={unavailable} /> }} />;
}
