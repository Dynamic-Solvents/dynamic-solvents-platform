import { PublicPage } from "../public-site/PublicPage";
import { notFound } from "next/navigation";
import { teamIsPublished } from "../public-site/team-content";
import { pageData, publicMetadata } from "../public-site/content";

export const metadata = publicMetadata("team");

export default function MeetTheTeamPage() {
  if (!teamIsPublished) notFound();
  return <PublicPage page={pageData("team")} />;
}
