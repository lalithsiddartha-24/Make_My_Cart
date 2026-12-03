"use client";

import type { ChatStreamEvent, Plan, ShoppingRequirements } from "@make-my-cart/shared";
import { Loader2, MessageSquare, SendHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { HistoryMenu, type HistoryItem } from "@/components/chat/history-menu";
import { RequirementsCard, type QuotaInfo, type TaskInfo } from "@/components/chat/requirements-card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PanelHeader } from "@/components/workspace/panel";
import { readNdjson } from "@/lib/ndjson";
import { cn } from "@/lib/utils";

type ChatMessage = { id: string; role: "user" | "assistant"; content: string };

export type ChatPanelProps = {
  initial: {
    conversationId: string | null;
    messages: ChatMessage[];
    requirements: ShoppingRequirements | null;
    latestTask: TaskInfo | null;
  };
  plan: Plan;
  quota: QuotaInfo;
  history: HistoryItem[];
};

const EXAMPLES = [
  "Wireless noise-cancelling headphones under $200",
  "A 27-inch 4K monitor for photo editing, around $400",
  "Robot vacuum that handles pet hair, max $350",
];

export function ChatPanel({ initial, plan, quota, history }: ChatPanelProps) {
  const router = useRouter();
  const [conversationId, setConversationId] = useState(initial.conversationId);
  const [messages, setMessages] = useState<ChatMessage[]>(initial.messages);
  const [requirements, setRequirements] = useState(initial.requirements);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const localIdRef = useRef(0);

  // Keep the newest message in view while streaming, and when the
  // requirements card first appears (but not on every edit to it).
  const hasRequirements = requirements != null;
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, hasRequirements]);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function send(text: string) {
    const message = text.trim();
    if (!message || pending) return;
    setError(null);
    setPending(true);
    setInput("");
    const tempUserId = `local-${++localIdRef.current}`;
    const tempAssistantId = `${tempUserId}-reply`;
    setMessages((m) => [...m, { id: tempUserId, role: "user", content: message }]);

    const controller = new AbortController();
    abortRef.current = controller;
    let firstConversationId: string | null = null;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: conversationId ?? undefined, message }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Couldn't send your message.");
      }

      for await (const event of readNdjson<ChatStreamEvent>(res.body)) {
        switch (event.type) {
          case "conversation":
            if (!conversationId) firstConversationId = event.conversationId;
            setConversationId(event.conversationId);
            setMessages((m) => m.map((x) => (x.id === tempUserId ? { ...x, id: event.userMessageId } : x)));
            break;
          case "requirements":
            setRequirements(event.requirements);
            break;
          case "delta":
            setMessages((m) => {
              const last = m.at(-1);
              if (last?.id === tempAssistantId) {
                return [...m.slice(0, -1), { ...last, content: last.content + event.text }];
              }
              return [...m, { id: tempAssistantId, role: "assistant", content: event.text }];
            });
            break;
          case "done":
            setMessages((m) => m.map((x) => (x.id === tempAssistantId ? { ...x, id: event.messageId } : x)));
            break;
          case "error":
            setError(event.message);
            break;
        }
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(err instanceof Error ? err.message : "Couldn't send your message.");
      // Restore the draft if nothing was saved.
      if (!conversationId && !firstConversationId) {
        setMessages((m) => m.filter((x) => x.id !== tempUserId));
        setInput(message);
      }
    } finally {
      setPending(false);
      if (firstConversationId) {
        // Give the new conversation its own URL without a navigation, then
        // refresh server data (history list) in the background.
        window.history.replaceState(null, "", `/workspace/${firstConversationId}`);
      }
      router.refresh();
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send(input);
    }
  }

  const streaming = pending && messages.at(-1)?.role === "assistant";

  return (
    <>
      <PanelHeader title="Chat">
        <HistoryMenu items={history} currentId={conversationId} />
      </PanelHeader>

      <div ref={scrollRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4" aria-live="polite">
        {messages.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-muted">
              <MessageSquare className="size-5 text-muted-foreground" />
            </span>
            <p className="text-sm font-medium">What are you shopping for?</p>
            <p className="max-w-64 text-xs text-muted-foreground">
              Describe a product, your budget and the features you care about.
            </p>
            <div className="mt-2 flex w-full flex-col gap-2">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => void send(ex)}
                  disabled={pending}
                  className="rounded-lg border px-3 py-2 text-left text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={cn(
                "max-w-[85%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap",
                m.role === "user" ? "self-end bg-brand text-brand-foreground" : "self-start bg-muted",
              )}
            >
              {m.content}
            </div>
          ))
        )}
        {pending && !streaming && (
          <div className="flex items-center gap-2 self-start text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" /> Thinking…
          </div>
        )}
        {requirements && conversationId && (requirements.category || requirements.searchQuery) && (
          <RequirementsCard
            conversationId={conversationId}
            requirements={requirements}
            onChange={setRequirements}
            plan={plan}
            initialQuota={quota}
            initialTask={initial.latestTask}
            disabled={pending}
          />
        )}
        {error && (
          <p role="alert" className="self-start rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        )}
      </div>

      <form onSubmit={onSubmit} className="border-t p-3">
        <div className="flex items-end gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="e.g. Wireless headphones under $150 with good noise cancelling"
            className="max-h-40 min-h-11 resize-none"
            maxLength={2000}
            aria-label="Message"
          />
          <Button type="submit" size="icon" disabled={pending || !input.trim()} aria-label="Send">
            {pending ? <Loader2 className="animate-spin" /> : <SendHorizontal />}
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Enter to send · Shift+Enter for a new line
        </p>
      </form>
    </>
  );
}
