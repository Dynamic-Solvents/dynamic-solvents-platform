import { PublicPage } from "./public-site/PublicPage";
import { pageData, publicMetadata } from "./public-site/content";

export const metadata = publicMetadata("home");

export default function HomePage() {
  return <PublicPage page={pageData("home")} />;
}
