import { prisma } from "@make-my-cart/db";
import { PLAN_LIMITS, ShoppingRequirementsSchema, validateForSearch } from "@make-my-cart/shared";
import { headers } from "next/headers";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { QuotaExceededError, createTaskWithQuota } from "@/lib/quota";
import { rateLimit } from "@/lib/rate-limit";
import { redis } from "@/lib/redis";

const BodySchema = z.object({
  conversationId: z.string().min(1).max(64),
  requirements: ShoppingRequirementsSchema,
});

/**
 * Starts a search: validates the (possibly user-edited) requirements, checks
 * the plan quota and queues an AgentTask. The browsing worker arrives in Phase 3.
 */
export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Not signed in" }, { status: 401 });
  const { user } = session;
  const plan = (user.plan ?? "FREE") as keyof typeof PLAN_LIMITS;

  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid requirements" }, { status: 400 });
  const { conversationId, requirements } = parsed.data;

  const problems = validateForSearch(requirements);
  if (problems.length) return Response.json({ error: problems.join(" ") }, { status: 422 });

  const limit = await rateLimit(redis, `task:${user.id}`, 3, 60_000);
  if (!limit.ok) {
    return Response.json(
      { error: "Too many searches at once. Wait a moment." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)) } },
    );
  }

  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, userId: user.id },
    select: { id: true },
  });
  if (!conversation) return Response.json({ error: "Conversation not found" }, { status: 404 });

  const prompt = requirements.searchQuery ?? requirements.category ?? "";
  try {
    const { task, quota } = await createTaskWithQuota({
      userId: user.id,
      plan,
      conversationId,
      prompt,
      requirements,
    });
    await prisma.conversation.update({ where: { id: conversationId }, data: { requirements } });
    return Response.json(
      { task: { id: task.id, status: task.status }, quota, retailers: PLAN_LIMITS[plan].retailers },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof QuotaExceededError) {
      return Response.json(
        {
          error:
            plan === "GUEST"
              ? "You've used both demo searches. Create a free account to keep going."
              : plan === "FREE"
                ? "You've used this month's free searches. Upgrade to Pro for more."
                : "You've reached this month's search limit.",
          quota: err.quota,
        },
        { status: 402 },
      );
    }
    throw err;
  }
}
