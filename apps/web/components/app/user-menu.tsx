"use client";

import { LogIn, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { authClient } from "@/lib/auth-client";

export type MenuUser = {
  name: string;
  email: string;
  image: string | null;
  isGuest: boolean;
  plan: string;
};

export function UserMenu({ user }: { user: MenuUser }) {
  const router = useRouter();

  async function signOut() {
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  const label = user.isGuest ? "Guest" : user.name || user.email;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Account menu" className="rounded-full">
          {user.image ? (
            // eslint-disable-next-line @next/next/no-img-element -- remote avatar, tiny
            <img src={user.image} alt="" className="size-7 rounded-full" referrerPolicy="no-referrer" />
          ) : (
            <span className="flex size-7 items-center justify-center rounded-full bg-muted">
              <UserRound className="size-4" />
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="flex flex-col gap-1">
          <span className="truncate font-medium">{label}</span>
          {!user.isGuest && user.name && (
            <span className="truncate text-xs font-normal text-muted-foreground">{user.email}</span>
          )}
          <Badge variant="secondary" className="mt-1 w-fit">
            {user.plan.charAt(0) + user.plan.slice(1).toLowerCase()} plan
          </Badge>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {user.isGuest && (
          <DropdownMenuItem asChild>
            <Link href="/sign-in">
              <LogIn /> Create an account
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={signOut}>
          <LogOut /> {user.isGuest ? "End guest session" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
