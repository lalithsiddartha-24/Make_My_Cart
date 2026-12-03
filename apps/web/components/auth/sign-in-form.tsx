"use client";

import { Loader2, Mail, MailCheck } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import { GuestDemoButton } from "@/components/auth/guest-demo-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { authClient } from "@/lib/auth-client";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Only allow same-site paths as the post-sign-in destination (no open redirects). */
function safeNext(next: string | null): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/workspace";
}

const ERRORS: Record<string, string> = {
  EXPIRED_TOKEN: "That sign-in link has expired. Request a new one.",
  INVALID_TOKEN: "That sign-in link is invalid or was already used.",
};

export function SignInForm({ googleEnabled }: { googleEnabled: boolean }) {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const linkError = params.get("error");

  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "google">("idle");
  const [error, setError] = useState<string | null>(
    linkError ? (ERRORS[linkError] ?? "Sign-in failed. Please try again.") : null,
  );

  async function sendLink(e: FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!EMAIL_RE.test(value)) {
      setError("Enter a valid email address.");
      return;
    }
    setError(null);
    setStatus("sending");
    const { error } = await authClient.signIn.magicLink({
      email: value,
      callbackURL: next,
      errorCallbackURL: "/sign-in",
    });
    if (error) {
      setStatus("idle");
      setError(
        error.status === 429
          ? "Too many attempts. Wait a minute and try again."
          : "Couldn't send the link. Please try again.",
      );
      return;
    }
    setStatus("sent");
  }

  async function signInWithGoogle() {
    setError(null);
    setStatus("google");
    const { error } = await authClient.signIn.social({ provider: "google", callbackURL: next });
    if (error) {
      setStatus("idle");
      setError("Google sign-in failed. Please try again.");
    }
  }

  if (status === "sent") {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <MailCheck className="size-8 text-brand" />
        <h2 className="text-lg font-medium">Check your email</h2>
        <p className="text-sm text-muted-foreground">
          We sent a sign-in link to <span className="font-medium text-foreground">{email.trim()}</span>.
          It expires in 10 minutes.
        </p>
        {process.env.NODE_ENV === "development" && (
          <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
            Dev mode: without RESEND_API_KEY the link is printed in the Next.js server console.
          </p>
        )}
        <Button variant="ghost" size="sm" onClick={() => setStatus("idle")}>
          Use a different email
        </Button>
      </div>
    );
  }

  const busy = status === "sending" || status === "google";

  return (
    <div className="flex flex-col gap-4">
      {googleEnabled && (
        <>
          <Button variant="outline" onClick={signInWithGoogle} disabled={busy}>
            {status === "google" ? <Loader2 className="animate-spin" /> : <GoogleIcon />}
            Continue with Google
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <Separator className="flex-1" /> or <Separator className="flex-1" />
          </div>
        </>
      )}

      <form onSubmit={sendLink} className="flex flex-col gap-2" noValidate>
        <label htmlFor="email" className="text-sm font-medium">
          Email
        </label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={busy}
          aria-invalid={Boolean(error) || undefined}
        />
        <Button type="submit" disabled={busy}>
          {status === "sending" ? <Loader2 className="animate-spin" /> : <Mail />}
          Email me a sign-in link
        </Button>
      </form>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <Separator className="flex-1" /> no account needed <Separator className="flex-1" />
      </div>
      <GuestDemoButton variant="secondary" className="w-full">
        Try the demo as a guest
      </GuestDemoButton>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.77.42 3.45 1.18 4.94l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  );
}
