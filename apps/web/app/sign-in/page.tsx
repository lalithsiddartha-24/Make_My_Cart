import type { Metadata } from "next";
import { Suspense } from "react";

import { SignInForm } from "@/components/auth/sign-in-form";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { authProviders } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="flex h-14 items-center justify-between px-4 sm:px-6">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <Card className="w-full max-w-sm">
          <CardHeader className="text-center">
            <CardTitle className="text-xl">Sign in to Make My Cart</CardTitle>
            <CardDescription>Save your searches, history and products.</CardDescription>
          </CardHeader>
          <CardContent>
            {/* The form reads ?next= and ?error= from the URL (runtime data). */}
            <Suspense fallback={<Skeleton className="h-48 w-full" />}>
              <SignInForm googleEnabled={authProviders.google} />
            </Suspense>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
