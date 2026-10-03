import { PublicPage } from "../public-site/PublicPage";
import { pageData, publicMetadata } from "../public-site/content";

export const metadata = publicMetadata("quote");

export default function QuotePage() {
  return <PublicPage page={pageData("quote")} />;
}
