import type { NextRequest } from "next/server";
import { updateSession } from "./lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = { matcher: ["/operations/:path*", "/api/staff/:path*", "/api/operations/:path*", "/client/:path*", "/api/client/:path*", "/portal/:path*"] };
