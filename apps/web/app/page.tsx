import { Activity, Globe, MessageSquare } from "lucide-react";
import Link from "next/link";

import { GuestDemoButton } from "@/components/auth/guest-demo-button";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// Placeholder landing page for Phase 1. The real marketing page comes in Phase 7.
const panels = [
  {
    icon: MessageSquare,
    title: "Describe it",
    description: "Tell the agent what you need, your budget and the features that matter.",
  },
  {
    icon: Globe,
    title: "Watch it browse",
    description: "See the agent open real retailer pages live, with every click and scroll shown.",
  },
  {
    icon: Activity,
    title: "Get sourced picks",
    description: "Ranked recommendations with prices, ratings, links and when each was checked.",
  },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="flex h-14 items-center justify-between border-b px-4 sm:px-6">
        <Logo />
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <Button variant="ghost" size="sm" asChild>
            <Link href="/sign-in">Sign in</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center px-4 py-20 text-center sm:px-6">
        <Badge variant="secondary" className="mb-6">
          Phase 1 · Foundation
        </Badge>
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Your personal AI shopping agent, browsing live
        </h1>
        <p className="mt-4 max-w-xl text-muted-foreground text-pretty">
          Describe what you want. Watch the agent compare real products across stores, then get
          transparent, sourced recommendations.
        </p>
        <div className="mt-8 flex items-start gap-3">
          <GuestDemoButton />
          <Button variant="outline" asChild>
            <Link href="/sign-in">Sign in</Link>
          </Button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">No sign-up needed for the demo.</p>

        <div className="mt-16 grid w-full gap-4 text-left sm:grid-cols-3">
          {panels.map(({ icon: Icon, title, description }) => (
            <Card key={title}>
              <CardHeader>
                <Icon className="mb-2 size-5 text-brand" />
                <CardTitle>{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </main>
    </div>
  );
}
