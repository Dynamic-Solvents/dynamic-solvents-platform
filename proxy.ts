import type { NextRequest } from "next/server";
import { updateSession } from "./lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = { matcher: ["/login/:path*", "/account-security/:path*", "/settings/:path*", "/assignments/:path*", "/driver/:path*", "/api/auth/:path*", "/api/driver/:path*", "/operations/:path*", "/api/staff/:path*", "/api/operations/:path*", "/client/:path*", "/api/client/:path*"] };
