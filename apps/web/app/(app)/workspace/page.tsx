import { Activity, Globe, MessageSquare, SendHorizontal } from "lucide-react";
import type { Metadata } from "next";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, PanelHeader } from "@/components/workspace/panel";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";

export const metadata: Metadata = { title: "Workspace" };

// Phase 1 shell: layout and empty states only. Chat arrives in Phase 2,
// the live browser in Phase 4, activity events in Phases 3–4.
export default function WorkspacePage() {
  return (
    <WorkspaceShell
      chat={
        <>
          <PanelHeader title="Chat" />
          <EmptyState
            icon={MessageSquare}
            title="What are you shopping for?"
            description="Describe a product, your budget and the features you care about."
          />
          <div className="border-t p-3">
            <div className="flex items-end gap-2">
              <Textarea
                placeholder="e.g. Wireless headphones under $150 with good noise cancelling"
                className="max-h-40 min-h-11 resize-none"
                disabled
              />
              <Button size="icon" disabled aria-label="Send">
                <SendHorizontal />
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">The agent is coming in Phase 2.</p>
          </div>
        </>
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
