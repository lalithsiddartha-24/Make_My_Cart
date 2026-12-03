import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/lib/auth";

// All Better Auth endpoints: /api/auth/sign-in/*, /api/auth/callback/google, ...
export const { GET, POST } = toNextJsHandler(auth);
