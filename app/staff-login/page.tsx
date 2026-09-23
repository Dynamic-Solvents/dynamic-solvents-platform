import { redirect } from "next/navigation";

export default async function StaffLoginRedirect({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const forwarded = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") forwarded.set(key, value);
  }

  const suffix = forwarded.toString();
  redirect(suffix ? `/login?${suffix}` : "/login");
}
