import { PublicPage } from "../public-site/PublicPage";
import { pageData, publicMetadata } from "../public-site/content";

export const metadata = publicMetadata("about");

export default function AboutPage() {
  return <PublicPage page={pageData("about")} />;
}
