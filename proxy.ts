import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "./lib/supabase/middleware";

const workspacePages = ["/login", "/staff-login", "/operations", "/staff", "/portal", "/client"];
const workspaceApis = ["/api/operations", "/api/client", "/api/staff"];
const workspaceCallbacks = new Set(["/auth/callback", "/auth/confirm"]);
const unavailableHeaders = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

function inFamily(pathname: string, root: string) {
  return pathname === root || pathname.startsWith(root + "/");
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const driverPath = inFamily(pathname, "/driver");

  // Careers handlers already enforce their own administrator and MFA checks.
  // Published vacancies must remain readable without starting a staff session.
  const careerAdmin = inFamily(pathname, "/api/careers/admin");
  const vacancies = inFamily(pathname, "/api/careers/vacancies");
  const vacancyWrite = vacancies && request.method !== "GET" && request.method !== "HEAD";

  // This is a server runtime allow switch, not authentication or a client flag.
  // Leave authorization and session refresh in place when it is open.
  if (process.env.WORKSPACE_ACCESS_ENABLED !== "1") {
    if (careerAdmin || vacancyWrite || workspaceApis.some((root) => inFamily(pathname, root))) {
      return NextResponse.json(
        { error: "Workspace access is temporarily unavailable." },
        { status: 503, headers: unavailableHeaders },
      );
    }
    if (workspacePages.some((root) => inFamily(pathname, root)) ||
        workspaceCallbacks.has(pathname.replace(/\/$/, ""))) {
      // Discard query parameters and never replay a POST or its invitation token.
      return NextResponse.redirect(new URL("/workspace-closed", request.url), {
        status: 303, headers: unavailableHeaders,
      });
    }
  }

  if (careerAdmin || vacancies) return NextResponse.next();

  // Login and link handlers already own their own authentication. The driver
  // shell is also used offline and must still load without Supabase in previews.
  if (inFamily(pathname, "/login") || inFamily(pathname, "/staff-login") ||
      workspaceCallbacks.has(pathname.replace(/\/$/, "")) ||
      (driverPath && (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY))) {
    return NextResponse.next();
  }
  return updateSession(request);
}

// Keep the list literal: Next/Vinext statically read the matcher.
export const config = {
  matcher: [
    "/login/:path*", "/staff-login/:path*", "/operations/:path*", "/staff/:path*",
    "/portal/:path*", "/client/:path*", "/driver/:path*",
    "/api/careers/admin/:path*", "/api/careers/vacancies/:path*",
    "/auth/callback", "/auth/confirm",
    "/api/operations/:path*", "/api/client/:path*", "/api/staff/:path*",
  ],
};
