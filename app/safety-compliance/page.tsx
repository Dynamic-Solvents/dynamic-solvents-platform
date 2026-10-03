import { PublicPage } from "../public-site/PublicPage";
import { pageData, publicMetadata } from "../public-site/content";

export const metadata = publicMetadata("safety");

export default function SafetyPage() {
  return <PublicPage page={pageData("safety")} />;
}
