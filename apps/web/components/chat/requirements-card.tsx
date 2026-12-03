"use client";

import { validateForSearch, type Plan, type ShoppingRequirements } from "@make-my-cart/shared";
import { CheckCircle2, Loader2, Pencil, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type QuotaInfo = { used: number; limit: number; remaining: number; resetsAt: string | null };
export type TaskInfo = { id: string; status: string };

type Props = {
  conversationId: string;
  requirements: ShoppingRequirements;
  onChange: (r: ShoppingRequirements) => void;
  plan: Plan;
  initialQuota: QuotaInfo;
  initialTask: TaskInfo | null;
  disabled?: boolean;
};

const money = (n: number) => `$${n.toLocaleString("en-US")}`;
const list = (s: string) =>
  s.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 12);

function budgetText(r: ShoppingRequirements) {
  if (r.budgetMin != null && r.budgetMax != null) return `${money(r.budgetMin)} – ${money(r.budgetMax)}`;
  if (r.budgetMax != null) return `Up to ${money(r.budgetMax)}`;
  if (r.budgetMin != null) return `From ${money(r.budgetMin)}`;
  return "Not set";
}

export function RequirementsCard({
  conversationId,
  requirements: r,
  onChange,
  plan,
  initialQuota,
  initialTask,
  disabled,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [quota, setQuota] = useState(initialQuota);
  const [task, setTask] = useState(initialTask);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<{ message: string; upgrade?: boolean } | null>(null);

  const problems = validateForSearch(r);
  const outOfQuota = quota.remaining <= 0;

  async function startSearch() {
    setStarting(true);
    setError(null);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, requirements: r }),
      });
      const body = await res.json().catch(() => null);
      if (res.status === 402) {
        if (body?.quota) setQuota(body.quota);
        setError({ message: body?.error ?? "Search limit reached.", upgrade: true });
        return;
      }
      if (!res.ok) throw new Error(body?.error ?? "Couldn't start the search.");
      setTask(body.task);
      setQuota(body.quota);
    } catch (err) {
      setError({ message: err instanceof Error ? err.message : "Couldn't start the search." });
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-background p-3 text-sm">
      <div className="flex items-center justify-between">
        <p className="font-medium">Search requirements</p>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={editing ? "Done editing" : "Edit requirements"}
          onClick={() => setEditing((e) => !e)}
          disabled={disabled}
        >
          {editing ? <CheckCircle2 /> : <Pencil />}
        </Button>
      </div>

      {editing ? (
        <div className="flex flex-col gap-2">
          <Field label="Looking for">
            <Input
              value={r.category ?? ""}
              onChange={(e) => onChange({ ...r, category: e.target.value || null })}
            />
          </Field>
          <Field label="Search phrase">
            <Input
              value={r.searchQuery ?? ""}
              onChange={(e) => onChange({ ...r, searchQuery: e.target.value || null })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Min $">
              <Input
                type="number"
                min={0}
                inputMode="decimal"
                value={r.budgetMin ?? ""}
                onChange={(e) => onChange({ ...r, budgetMin: e.target.value === "" ? null : Math.max(0, Number(e.target.value)) })}
              />
            </Field>
            <Field label="Max $">
              <Input
                type="number"
                min={0}
                inputMode="decimal"
                value={r.budgetMax ?? ""}
                onChange={(e) => onChange({ ...r, budgetMax: e.target.value === "" ? null : Math.max(0, Number(e.target.value)) })}
              />
            </Field>
          </div>
          <ListField label="Must have" value={r.mustHave} onChange={(v) => onChange({ ...r, mustHave: v })} />
          <ListField label="Nice to have" value={r.niceToHave} onChange={(v) => onChange({ ...r, niceToHave: v })} />
          <ListField label="Preferred brands" value={r.preferredBrands} onChange={(v) => onChange({ ...r, preferredBrands: v })} />
          <ListField label="Avoid brands" value={r.excludedBrands} onChange={(v) => onChange({ ...r, excludedBrands: v })} />
        </div>
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs">
          <dt className="text-muted-foreground">Looking for</dt>
          <dd>{r.category ?? r.searchQuery}</dd>
          <dt className="text-muted-foreground">Budget</dt>
          <dd>{budgetText(r)}</dd>
          {r.mustHave.length > 0 && <Chips label="Must have" items={r.mustHave} />}
          {r.niceToHave.length > 0 && <Chips label="Nice to have" items={r.niceToHave} />}
          {r.preferredBrands.length > 0 && <Chips label="Brands" items={r.preferredBrands} />}
          {r.excludedBrands.length > 0 && <Chips label="Avoid" items={r.excludedBrands} />}
          {r.minRating != null && (
            <>
              <dt className="text-muted-foreground">Rating</dt>
              <dd>{r.minRating}+ stars</dd>
            </>
          )}
        </dl>
      )}

      {r.missingInfo.length > 0 && !task && (
        <p className="text-xs text-muted-foreground">
          Could help: {r.missingInfo.join("; ")}
        </p>
      )}
      {problems.length > 0 && <p className="text-xs text-destructive">{problems.join(" ")}</p>}

      {task ? (
        <div className="rounded-lg bg-brand/10 px-3 py-2 text-xs">
          <p className="font-medium">
            Search queued <Badge variant="outline" className="ml-1">{task.status.toLowerCase()}</Badge>
          </p>
          <p className="mt-1 text-muted-foreground">
            The live browsing agent arrives in Phase 3; this task will run once it&apos;s connected.
          </p>
        </div>
      ) : (
        <Button
          onClick={startSearch}
          disabled={disabled || starting || problems.length > 0 || outOfQuota}
          className="bg-brand text-brand-foreground hover:bg-brand/90"
        >
          {starting ? <Loader2 className="animate-spin" /> : <Search />}
          Start search
        </Button>
      )}

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error.message}{" "}
          {error.upgrade && (
            <Link href={plan === "GUEST" ? "/sign-in" : "/billing"} className="font-medium underline underline-offset-4">
              {plan === "GUEST" ? "Create an account" : "See plans"}
            </Link>
          )}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        {quota.remaining} of {quota.limit} searches left
        {plan === "GUEST" ? " in the demo" : " this month"}
      </p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      {label}
      {children}
    </label>
  );
}

/** Comma-separated list input that keeps the user's raw text while typing. */
function ListField({ label, value, onChange }: { label: string; value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState(value.join(", "));
  return (
    <Field label={label}>
      <Input
        value={text}
        placeholder="Comma-separated"
        onChange={(e) => {
          setText(e.target.value);
          onChange(list(e.target.value));
        }}
      />
    </Field>
  );
}

function Chips({ label, items }: { label: string; items: string[] }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex flex-wrap gap-1">
        {items.map((x) => (
          <Badge key={x} variant="secondary" className="font-normal">
            {x}
          </Badge>
        ))}
      </dd>
    </>
  );
}
