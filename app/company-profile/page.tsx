import { PublicPage } from "../public-site/PublicPage";
import { pageData, publicMetadata } from "../public-site/content";

export const metadata = publicMetadata("profile");

export default function ProfilePage() {
  return <PublicPage page={pageData("profile")} />;
}
