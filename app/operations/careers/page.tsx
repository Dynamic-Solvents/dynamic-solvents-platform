import Link from "next/link";
import { redirect } from "next/navigation";
import { requireCareerAdmin } from "../../../lib/careers/server";
import { CareersAdmin } from "./CareersAdmin";

export const metadata = { title: "Careers administration", robots: { index: false, follow: false } };
export default async function CareersAdminPage() {
  if (!await requireCareerAdmin()) redirect("/operations");
  return <main className="career-admin shell section-pad"><p><Link href="/operations">← Operations</Link></p><h1>Careers administration</h1><p>Publish vacancies and review private applications.</p><CareersAdmin/></main>;
}
