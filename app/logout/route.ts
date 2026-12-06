import { NextResponse } from "next/server";

/**
 * Sign-out is a confirm in the workspace sidebar now. Old bookmarks to /logout land on the home page.
 * A GET never signs anyone out: that would let any link or prefetch end a session.
 */
export function GET(request: Request) {
  return NextResponse.redirect(new URL("/", request.url), 303);
}
