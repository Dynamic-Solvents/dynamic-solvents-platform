import { redirect } from "next/navigation";
import { safeWorkspaceReturnPath } from "../../../lib/account-security/policy";

/** Compatibility for old bookmarks: there is one canonical authenticator flow. */
export default async function LegacyMfaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  redirect(`/account-security?next=${encodeURIComponent(safeWorkspaceReturnPath(params.next))}&intent=signin`);
}
