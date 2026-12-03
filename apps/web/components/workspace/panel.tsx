import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

// Server-renderable panel pieces. Kept out of workspace-shell.tsx ("use client")
// so server pages can pass icon components to them.

export function PanelHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex h-11 shrink-0 items-center justify-between border-b px-4">
      <h2 className="text-sm font-medium">{title}</h2>
      {children}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-muted">
        <Icon className="size-5 text-muted-foreground" />
      </span>
      <p className="text-sm font-medium">{title}</p>
      <p className="max-w-64 text-xs text-muted-foreground">{description}</p>
    </div>
  );
}
