import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { auth } from "@/lib/auth";

/**
 * The current session, validated against the database. Deduplicated per request.
 * Reads request headers, so callers must render inside <Suspense> (Cache Components).
 */
export const getSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() });
});

/** Like getSession, but redirects to /sign-in when there is no valid session. */
export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  return session;
}
