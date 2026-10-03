import { PublicPage } from "../public-site/PublicPage";
import { pageData, publicMetadata } from "../public-site/content";

export const metadata = publicMetadata("coverage");

export default function CoveragePage() {
  return <PublicPage page={pageData("coverage")} />;
}
