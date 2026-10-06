import { PublicPage } from "../public-site/PublicPage";
import { pageData, publicMetadata } from "../public-site/content";

export const metadata = publicMetadata("services");

export default function ServicesPage() {
  return <PublicPage page={pageData("services")} />;
}
