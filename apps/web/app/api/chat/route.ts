import { prisma } from "@make-my-cart/db";
import {
  PLAN_LIMITS,
  ShoppingRequirementsSchema,
  validateForSearch,
  type ChatStreamEvent,
  type ShoppingRequirements,
} from "@make-my-cart/shared";
import { headers } from "next/headers";
import { z } from "zod";

import { CHAT_MODEL, anthropic, chatSystemPrompt, describeAiError, extractRequirements } from "@/lib/ai";
import { auth } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { redis } from "@/lib/redis";

const BodySchema = z.object({
  conversationId: z.string().min(1).max(64).optional(),
  message: z.string().trim().min(1).max(2000),
});

/** How many earlier messages are sent to the model. */
const HISTORY_LIMIT = 20;

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Not signed in" }, { status: 401 });
  const { user } = session;
  const plan = (user.plan ?? "FREE") as keyof typeof PLAN_LIMITS;

  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const { message } = parsed.data;

  const limit = await rateLimit(redis, `chat:${user.id}`, PLAN_LIMITS[plan].chatPerMinute, 60_000);
  if (!limit.ok) {
    return Response.json(
      { error: "You're sending messages too quickly. Wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)) } },
    );
  }

  // Load (and authorise) or create the conversation.
  let conversation = parsed.data.conversationId
    ? await prisma.conversation.findFirst({
        where: { id: parsed.data.conversationId, userId: user.id },
      })
    : null;
  if (parsed.data.conversationId && !conversation) {
    return Response.json({ error: "Conversation not found" }, { status: 404 });
  }
  conversation ??= await prisma.conversation.create({
    data: { userId: user.id, title: message.slice(0, 60) },
  });

  const history = await prisma.message.findMany({
    where: { conversationId: conversation.id, role: { in: ["USER", "ASSISTANT"] } },
    orderBy: { createdAt: "desc" },
    take: HISTORY_LIMIT,
    select: { role: true, content: true },
  });
  const userMessage = await prisma.message.create({
    data: { conversationId: conversation.id, role: "USER", content: message },
  });
  const turns = [
    ...history.reverse().map((m) => ({
      role: m.role === "USER" ? ("user" as const) : ("assistant" as const),
      content: m.content,
    })),
    { role: "user" as const, content: message },
  ];
  const previous = ShoppingRequirementsSchema.safeParse(conversation.requirements);
  const conversationId = conversation.id;
  const isNew = !parsed.data.conversationId;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ChatStreamEvent) =>
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      send({ type: "conversation", conversationId, userMessageId: userMessage.id });

      try {
        // 1) Structured extraction of what the shopper wants.
        const { requirements } = await extractRequirements(
          turns,
          previous.success ? previous.data : null,
        );
        send({ type: "requirements", requirements });
        await saveRequirements(conversationId, requirements, isNew);

        // 2) Stream the conversational reply.
        const reply = anthropic().messages.stream(
          {
            model: CHAT_MODEL,
            max_tokens: 1024,
            output_config: { effort: "low" },
            system: chatSystemPrompt(requirements, validateForSearch(requirements)),
            messages: turns,
          },
          { signal: req.signal },
        );
        reply.on("text", (text) => send({ type: "delta", text }));
        const final = await reply.finalMessage();

        let text = final.content
          .flatMap((b) => (b.type === "text" ? [b.text] : []))
          .join("")
          .trim();
        if (final.stop_reason === "refusal" || !text) {
          text = "Sorry, I can't help with that one. What would you like to shop for?";
          send({ type: "delta", text });
        }
        const saved = await prisma.message.create({
          data: { conversationId, role: "ASSISTANT", content: text },
        });
        send({ type: "done", messageId: saved.id });
      } catch (err) {
        if (!req.signal.aborted) {
          console.error("[chat] generation failed", err);
          send({ type: "error", message: describeAiError(err) });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function saveRequirements(id: string, requirements: ShoppingRequirements, isNew: boolean) {
  await prisma.conversation.update({
    where: { id },
    data: {
      requirements,
      // Give new conversations a readable title once we know the category.
      ...(isNew && requirements.category ? { title: capitalize(requirements.category).slice(0, 60) } : {}),
    },
  });
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
