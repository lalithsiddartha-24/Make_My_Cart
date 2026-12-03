"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ComponentProps } from "react";

import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

/** Starts a guest (anonymous) session and opens the workspace. */
export function GuestDemoButton({
  children = "Try live demo",
  ...props
}: ComponentProps<typeof Button>) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setPending(true);
    setError(null);

    // Already signed in (guest or real account): just go to the workspace.
    const { data: session } = await authClient.getSession();
    if (session) {
      router.push("/workspace");
      return;
    }

    const { error } = await authClient.signIn.anonymous();
    if (error) {
      setPending(false);
      setError("Couldn't start the demo. Please try again.");
      return;
    }
    router.push("/workspace");
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <Button onClick={start} disabled={pending} {...props}>
        {pending && <Loader2 className="animate-spin" />}
        {children}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
