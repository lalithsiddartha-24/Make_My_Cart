import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Fast, optimistic gate for app pages: redirects visitors with no session cookie
 * to /sign-in. It does NOT validate the session — every protected page and
 * server action still checks it with requireSession() / auth.api.getSession().
 */
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    const signIn = new URL("/sign-in", request.url);
    signIn.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(signIn);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/workspace/:path*", "/history/:path*", "/saved/:path*", "/settings/:path*", "/billing/:path*"],
};
