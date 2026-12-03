import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { UserMenu } from "@/components/app/user-menu";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Skeleton } from "@/components/ui/skeleton";
import { requireSession } from "@/lib/session";

/** Every page under (app) requires a valid session (proxy.ts only checks the cookie). */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between border-b px-4">
        <Logo href="/workspace" />
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <Suspense fallback={<Skeleton className="size-7 rounded-full" />}>
            <AccountMenu />
          </Suspense>
        </div>
      </header>
      <Suspense fallback={<Skeleton className="m-4 flex-1 rounded-xl" />}>
        <Authed>{children}</Authed>
      </Suspense>
    </div>
  );
}

async function AccountMenu() {
  const { user } = await requireSession();
  return (
    <UserMenu
      user={{
        name: user.name,
        email: user.email,
        image: user.image ?? null,
        isGuest: Boolean(user.isAnonymous),
        plan: user.plan ?? "FREE",
      }}
    />
  );
}

async function Authed({ children }: { children: ReactNode }) {
  const { user } = await requireSession();
  return (
    <>
      {user.isAnonymous && (
        <div className="shrink-0 border-b bg-brand/10 px-4 py-2 text-center text-sm">
          You&apos;re using a guest demo.{" "}
          <Link href="/sign-in" className="font-medium text-brand underline-offset-4 hover:underline">
            Create a free account
          </Link>{" "}
          to keep your searches.
        </div>
      )}
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </>
  );
}
