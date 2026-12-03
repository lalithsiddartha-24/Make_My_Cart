import "server-only";

import { prisma } from "@make-my-cart/db";
import {
  periodStart,
  quotaStatus,
  type Plan,
  type QuotaStatus,
  type ShoppingRequirements,
} from "@make-my-cart/shared";

export async function getQuota(userId: string, plan: Plan): Promise<QuotaStatus> {
  const used = await prisma.usageRecord.count({
    where: { userId, periodStart: periodStart(plan) },
  });
  return quotaStatus(plan, used);
}

export class QuotaExceededError extends Error {
  constructor(public readonly quota: QuotaStatus) {
    super("Task quota exceeded");
  }
}

/**
 * Creates a QUEUED agent task and its usage record, enforcing the plan quota.
 * A per-user advisory lock serialises concurrent requests so two tabs can't
 * both pass the count check and overshoot the limit.
 */
export async function createTaskWithQuota(input: {
  userId: string;
  plan: Plan;
  conversationId: string;
  prompt: string;
  requirements: ShoppingRequirements;
  parentTaskId?: string;
}) {
  const start = periodStart(input.plan);
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"quota:" + input.userId}))`;
    const used = await tx.usageRecord.count({
      where: { userId: input.userId, periodStart: start },
    });
    const quota = quotaStatus(input.plan, used);
    if (quota.remaining <= 0) throw new QuotaExceededError(quota);

    const task = await tx.agentTask.create({
      data: {
        userId: input.userId,
        conversationId: input.conversationId,
        prompt: input.prompt,
        requirements: input.requirements,
        parentTaskId: input.parentTaskId,
      },
    });
    await tx.usageRecord.create({
      data: { userId: input.userId, taskId: task.id, periodStart: start },
    });
    return { task, quota: quotaStatus(input.plan, used + 1) };
  });
}
