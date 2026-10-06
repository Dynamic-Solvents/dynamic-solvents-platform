import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabasePublicConfig } from "./env";

export async function createSupabaseServerClient({ requireCookieWrites = false }: { requireCookieWrites?: boolean } = {}) {
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabasePublicConfig();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(values) {
        try {
          values.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch (error) {
          if (requireCookieWrites) throw error;
          // Server Components cannot write cookies. proxy.ts refreshes sessions.
        }
      },
    },
  });
}
