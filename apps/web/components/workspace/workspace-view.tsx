import { prisma } from "@make-my-cart/db";
import { ShoppingRequirementsSchema, type Plan } from "@make-my-cart/shared";
import { Activity, Globe } from "lucide-react";
import { notFound } from "next/navigation";

import { ChatPanel } from "@/components/chat/chat-panel";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PanelHeader } from "@/components/workspace/panel";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { getQuota } from "@/lib/quota";
import { requireSession } from "@/lib/session";

/** Loads everything the workspace needs for one conversation (or a new one). */
export async function WorkspaceView({ conversationId }: { conversationId?: string }) {
  const { user } = await requireSession();
  const plan = (user.plan ?? "FREE") as Plan;

  const [conversation, recent, quota] = await Promise.all([
    conversationId
      ? prisma.conversation.findFirst({
          where: { id: conversationId, userId: user.id },
          include: {
            messages: {
              where: { role: { in: ["USER", "ASSISTANT"] } },
              orderBy: { createdAt: "asc" },
              select: { id: true, role: true, content: true },
            },
            tasks: {
              orderBy: { createdAt: "desc" },
              take: 1,
              select: { id: true, status: true },
            },
          },
        })
      : null,
    prisma.conversation.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      take: 20,
      select: { id: true, title: true, updatedAt: true },
    }),
    getQuota(user.id, plan),
  ]);
  if (conversationId && !conversation) notFound();

  const requirements = ShoppingRequirementsSchema.safeParse(conversation?.requirements);

  return (
    <WorkspaceShell
      chat={
        <ChatPanel
          // Remount when switching conversations so client state resets.
          key={conversation?.id ?? "new"}
          initial={{
            conversationId: conversation?.id ?? null,
            messages:
              conversation?.messages.map((m) => ({
                id: m.id,
                role: m.role === "USER" ? "user" : "assistant",
                content: m.content,
              })) ?? [],
            requirements: requirements.success ? requirements.data : null,
            latestTask: conversation?.tasks[0] ?? null,
          }}
          plan={plan}
          quota={{ ...quota, resetsAt: quota.resetsAt?.toISOString() ?? null }}
          history={recent.map((c) => ({ id: c.id, title: c.title, updatedAt: c.updatedAt.toISOString() }))}
        />
      }
      browser={
        <>
          <PanelHeader title="Live browser">
            <Badge variant="outline" className="gap-1.5">
              <span className="size-1.5 rounded-full bg-muted-foreground" /> Idle
            </Badge>
          </PanelHeader>
          <div className="flex h-9 shrink-0 items-center border-b px-3">
            <div className="w-full truncate rounded-md bg-muted px-3 py-1 text-xs text-muted-foreground">
              about:blank
            </div>
          </div>
          <EmptyState
            icon={Globe}
            title="No browser session"
            description="When the agent starts a task, you'll watch it browse retailer pages here in real time."
          />
        </>
      }
      activity={
        <>
          <PanelHeader title="Agent activity" />
          <EmptyState
            icon={Activity}
            title="Nothing yet"
            description="Steps, sites visited, products found and any errors will appear here as the agent works."
          />
        </>
      }
    />
  );
}
