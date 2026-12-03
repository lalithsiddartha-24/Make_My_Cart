import "server-only";

import { prisma } from "@make-my-cart/db";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { anonymous, magicLink } from "better-auth/plugins";

import { magicLinkEmail, sendEmail } from "@/lib/email";

const googleConfigured = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
);

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(prisma, { provider: "postgresql" }),

  // No passwords: sign-in is Google, magic link, or anonymous guest.
  emailAndPassword: { enabled: false },

  socialProviders: googleConfigured
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID!,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        },
      }
    : {},

  user: {
    additionalFields: {
      // Owned by the server (input: false): clients can't set their own plan.
      plan: {
        type: ["GUEST", "FREE", "PRO"],
        required: false,
        defaultValue: "FREE",
        input: false,
      },
    },
  },

  databaseHooks: {
    user: {
      create: {
        // Guests start on the GUEST plan; everyone else on FREE.
        before: async (user) => ({
          data: { ...user, plan: user.isAnonymous ? "GUEST" : "FREE" },
        }),
      },
    },
  },

  plugins: [
    anonymous({
      // Runs when a guest signs in with Google or a magic link. Their demo data
      // moves to the real account; Better Auth then deletes the guest user.
      onLinkAccount: async ({ anonymousUser, newUser }) => {
        await transferGuestData(anonymousUser.user.id, newUser.user.id);
      },
    }),
    magicLink({
      expiresIn: 60 * 10,
      sendMagicLink: async ({ email, url }) => {
        await sendEmail({ to: email, ...magicLinkEmail(url) });
      },
    }),
    nextCookies(), // must stay last
  ],
});

export const authProviders = { google: googleConfigured };

export type Session = typeof auth.$Infer.Session;

/** Moves everything a guest created to the account they just signed in with. */
async function transferGuestData(fromUserId: string, toUserId: string) {
  await prisma.$transaction(async (tx) => {
    // Saved products are unique per (user, product): drop guest duplicates first.
    const existing = await tx.savedProduct.findMany({
      where: { userId: toUserId },
      select: { productId: true },
    });
    await tx.savedProduct.deleteMany({
      where: { userId: fromUserId, productId: { in: existing.map((s) => s.productId) } },
    });

    await tx.savedProduct.updateMany({ where: { userId: fromUserId }, data: { userId: toUserId } });
    await tx.conversation.updateMany({ where: { userId: fromUserId }, data: { userId: toUserId } });
    await tx.agentTask.updateMany({ where: { userId: fromUserId }, data: { userId: toUserId } });
    await tx.usageRecord.updateMany({ where: { userId: fromUserId }, data: { userId: toUserId } });
  });
}
