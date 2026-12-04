import { redirect } from "next/navigation";

export default function LegacyResetPasswordPage() {
  redirect("/login/reset");
}
