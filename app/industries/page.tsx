import { PublicPage } from "../public-site/PublicPage";
import { pageData, publicMetadata } from "../public-site/content";

export const metadata = publicMetadata("industries");

export default function IndustriesPage() {
  return <PublicPage page={pageData("industries")} />;
}
