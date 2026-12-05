import { redirect } from "next/navigation";

export default function LegacyResetRedirect() {
  redirect("/login/reset");
}
