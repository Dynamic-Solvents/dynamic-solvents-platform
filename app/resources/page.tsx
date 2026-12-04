import { PublicPage } from "../public-site/PublicPage";
import { pageData, publicMetadata } from "../public-site/content";

export const metadata = publicMetadata("resources");

export default function ResourcesPage() {
  return <PublicPage page={pageData("resources")} />;
}
