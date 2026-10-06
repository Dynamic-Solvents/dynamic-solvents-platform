import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowRight, CalendarBlank, FileText, MapPin } from "@phosphor-icons/react/ssr";
import { careersAdmin } from "../../../lib/careers/server";
import { PublicPage } from "../../public-site/PublicPage";
import { RecipeSection } from "../../public-site/Sections";
import { pageData, type ContentSection } from "../../public-site/content";
import { vacancyArtwork } from "../../public-site/vacancy-artwork";
import { CareerApplicationForm } from "./CareerApplicationForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Careers",
  description: "Published careers at Dynamic Solvents, serving cargo enquiries across South Africa and sub-Saharan Africa.",
};

type PublishedVacancy = {
  id: string;
  title: string;
  location: string;
  employment_type: string;
  description: string;
  requirements: string;
  closing_date: string | null;
};

function RoleFacts({ section, page, vacancy }: { section: ContentSection; page: ReturnType<typeof pageData>; vacancy: PublishedVacancy }) {
  const facts = [
    { title: "Location", body: vacancy.location, icon: MapPin },
    { title: "Employment type", body: vacancy.employment_type, icon: FileText },
    { title: "Closing date", body: vacancy.closing_date ?? "Not specified", icon: CalendarBlank },
  ];
  return <RecipeSection section={section} page={page}><div className="ps-facts-row">{facts.map(({ title, body, icon: Icon }) => <article key={title}><Icon aria-hidden="true"/><div><h3>{title}</h3><p>{body}</p></div></article>)}</div></RecipeSection>;
}

function VacancyRole({ section, page, vacancy }: { section: ContentSection; page: ReturnType<typeof pageData>; vacancy: PublishedVacancy }) {
  return <RecipeSection section={section} page={page}><div className="ps-vacancy-details">
    <p className="ps-preserve-lines">{vacancy.description}</p>
    <article><h3>Requirements.</h3><p className="ps-preserve-lines">{vacancy.requirements}</p></article>
    {vacancy.closing_date && <p>Applications close {vacancy.closing_date}.</p>}
  </div></RecipeSection>;
}

function ClosedVacancy({ section, page }: { section: ContentSection; page: ReturnType<typeof pageData> }) {
  return <RecipeSection section={section} page={page}><div className="ps-vacancy-closed">
    <p>Applications are no longer being accepted.</p>
    <Link className="ps-button ps-button-primary" href="/careers">See current vacancies <ArrowRight aria-hidden="true" /></Link>
  </div></RecipeSection>;
}

function UnavailableVacancy({ section, page }: { section: ContentSection; page: ReturnType<typeof pageData> }) {
  return <RecipeSection section={section} page={page}><div className="ps-vacancy-closed">
    <p>Vacancy details are temporarily unavailable. Please check again shortly.</p>
    <Link className="ps-button ps-button-primary" href="/careers">See current vacancies <ArrowRight aria-hidden="true" /></Link>
  </div></RecipeSection>;
}

function Application({ section, page, vacancyId }: { section: ContentSection; page: ReturnType<typeof pageData>; vacancyId: string }) {
  return <RecipeSection section={section} page={page}><CareerApplicationForm vacancyId={vacancyId} /></RecipeSection>;
}

export default async function VacancyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  let vacancy: PublishedVacancy | null = null;
  let unavailable = false;
  try {
    const result = await careersAdmin().from("published_career_vacancies").select("id,title,location,employment_type,description,requirements,closing_date").eq("id", id).maybeSingle();
    if (result.error) throw result.error;
    vacancy = result.data as PublishedVacancy | null;
  } catch {
    unavailable = true;
  }
  const page = pageData("vacancy");
  const roleFacts = page.sections.find((section) => section.id === "role-facts")!;
  const role = page.sections.find((section) => section.id === "role")!;
  const application = page.sections.find((section) => section.id === "application")!;
  const privacy = page.sections.find((section) => section.id === "privacy")!;

  if (vacancy) {
    const record = vacancy;
    const assignedArtwork = vacancyArtwork[id] ?? null;
    const livePage = { ...page, route: `/careers/${id}`, hero: { ...page.hero, variant: assignedArtwork ? page.hero.variant : "ivory" }, sections: [roleFacts, role, application, privacy] };
    return <PublicPage page={livePage} heroAsset={assignedArtwork} heroCopy={{ title: record.title, intro: `${record.location} · ${record.employment_type}` }} overrides={{
      "role-facts": <RoleFacts section={roleFacts} page={livePage} vacancy={record} />,
      role: <VacancyRole section={role} page={livePage} vacancy={record} />,
      application: <Application section={application} page={livePage} vacancyId={record.id} />,
    }} />;
  }

  if (unavailable) {
    const unavailableRole: ContentSection = { ...role, heading: "Vacancy details are temporarily unavailable." };
    const unavailablePage = { ...page, route: `/careers/${id}`, hero: { ...page.hero, variant: "ivory" }, sections: [unavailableRole] };
    return <PublicPage page={unavailablePage} heroAsset={null} heroCopy={{ title: "Vacancy details are temporarily unavailable.", intro: "Please check again shortly or return to Careers." }} overrides={{ role: <UnavailableVacancy section={unavailableRole} page={unavailablePage} /> }} />;
  }

  const closedRole: ContentSection = { ...role, heading: "This vacancy has closed." };
  const closedPage = { ...page, route: `/careers/${id}`, hero: { ...page.hero, variant: "ivory" }, sections: [closedRole, privacy] };
  return <PublicPage page={closedPage} heroAsset={null} heroCopy={{ title: "This vacancy has closed.", intro: "Applications are no longer being accepted." }} overrides={{ role: <ClosedVacancy section={closedRole} page={closedPage} /> }} />;
}
