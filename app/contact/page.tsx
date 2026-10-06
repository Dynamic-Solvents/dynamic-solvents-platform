import { PublicPage } from "../public-site/PublicPage";
import { pageData, publicMetadata } from "../public-site/content";

export const metadata = publicMetadata("contact");

export default function ContactPage() {
  return <PublicPage page={pageData("contact")} />;
}
