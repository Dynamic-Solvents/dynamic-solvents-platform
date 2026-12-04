import { PublicPage } from "../public-site/PublicPage";
import { pageData, publicMetadata } from "../public-site/content";

export const metadata = publicMetadata("faqs");

export default function FaqsPage() {
  return <PublicPage page={pageData("faqs")} />;
}
