"use client";

import { History, Plus } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type HistoryItem = { id: string; title: string; updatedAt: string };

const fmt = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

export function HistoryMenu({ items, currentId }: { items: HistoryItem[]; currentId: string | null }) {
  return (
    <div className="flex items-center gap-1">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label="Past searches">
            <History />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72">
          <DropdownMenuLabel>Past searches</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {items.length === 0 && (
            <p className="px-2 py-1.5 text-xs text-muted-foreground">No conversations yet.</p>
          )}
          {items.map((c) => (
            <DropdownMenuItem key={c.id} asChild>
              <Link
                href={`/workspace/${c.id}`}
                aria-current={c.id === currentId ? "page" : undefined}
                className="flex justify-between gap-3 aria-[current=page]:font-medium"
              >
                <span className="truncate">{c.title}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {fmt.format(new Date(c.updatedAt))}
                </span>
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Button variant="ghost" size="icon-sm" aria-label="New search" asChild>
        <Link href="/workspace">
          <Plus />
        </Link>
      </Button>
    </div>
  );
}
