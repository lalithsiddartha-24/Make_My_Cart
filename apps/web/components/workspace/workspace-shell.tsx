"use client";

import { Activity, Globe, MessageSquare, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

type PanelId = "chat" | "browser" | "activity";

const PANELS: { id: PanelId; label: string; icon: LucideIcon }[] = [
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "browser", label: "Browser", icon: Globe },
  { id: "activity", label: "Activity", icon: Activity },
];

/**
 * Three-panel agent workspace. Desktop (lg+): Chat | Live browser | Activity side by side.
 * Mobile/tablet: one panel at a time, switched with the bottom tab bar.
 * Panels are rendered once and only hidden, so their state survives tab switches.
 */
export function WorkspaceShell({
  chat,
  browser,
  activity,
}: Record<PanelId, ReactNode>) {
  const [active, setActive] = useState<PanelId>("chat");
  const content: Record<PanelId, ReactNode> = { chat, browser, activity };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="grid min-h-0 flex-1 gap-3 p-3 lg:grid-cols-[340px_minmax(0,1fr)_300px]">
        {PANELS.map(({ id, label }) => (
          <section
            key={id}
            aria-label={label}
            className={cn(
              "min-h-0 flex-col overflow-hidden rounded-xl border bg-card",
              active === id ? "flex" : "hidden",
              "lg:flex",
            )}
          >
            {content[id]}
          </section>
        ))}
      </div>

      <nav className="grid shrink-0 grid-cols-3 border-t lg:hidden" aria-label="Workspace panels">
        {PANELS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActive(id)}
            aria-current={active === id ? "page" : undefined}
            className={cn(
              "flex flex-col items-center gap-1 py-2 text-xs text-muted-foreground",
              active === id && "text-foreground",
            )}
          >
            <Icon className={cn("size-4", active === id && "text-brand")} />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
