import type { Metadata } from "next";
import { ForgotFlow } from "./ForgotFlow";

export const metadata: Metadata = {
  title: "Forgot your password",
  robots: { index: false, follow: false },
};

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  return <ForgotFlow expired={params.expired === "1"} />;
}
