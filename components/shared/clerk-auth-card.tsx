"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ClerkFailed, ClerkLoaded, ClerkLoading, SignOutButton, useAuth } from "@clerk/nextjs";
import { Loader2 } from "lucide-react";
import { safeRedirectPath } from "@/lib/auth-redirect";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const RETRY_GUARD_KEY = "ca:auth-retry-at";
const RETRY_COOLDOWN_MS = 5000;

function AlreadySignedInCard({ target }: { target: string }) {
  const { getToken } = useAuth();
  const [restoring, setRestoring] = useState(true);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    let lastRetry = 0;
    try {
      lastRetry = Number(sessionStorage.getItem(RETRY_GUARD_KEY) ?? "0");
    } catch {
      lastRetry = 0;
    }

    if (Date.now() - lastRetry < RETRY_COOLDOWN_MS) {
      setRestoring(false);
      return;
    }

    let cancelled = false;
    void getToken({ skipCache: true })
      .catch(() => null)
      .then(() => {
        if (cancelled) return;
        try {
          sessionStorage.setItem(RETRY_GUARD_KEY, String(Date.now()));
        } catch {
          /* ignore */
        }
        window.location.replace(target);
      });

    return () => {
      cancelled = true;
    };
  }, [getToken, target]);

  return (
    <Card className="w-full max-w-sm border-border/80 bg-card/80 backdrop-blur">
      <CardHeader className="text-center">
        <CardTitle className="flex items-center justify-center gap-2 text-base">
          {restoring && <Loader2 className="size-4 animate-spin text-primary" aria-hidden />}
          {restoring ? "Restoring your session…" : "You’re already signed in"}
        </CardTitle>
        <CardDescription>
          {restoring
            ? "Taking you back to where you were."
            : "Continue to your destination or switch to another account."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <Button asChild className="w-full">
          <a href={target}>Continue</a>
        </Button>
        <SignOutButton redirectUrl="/sign-in">
          <Button variant="outline" className="w-full">
            Sign out to switch account
          </Button>
        </SignOutButton>
      </CardContent>
    </Card>
  );
}

/**
 * Wraps Clerk's <SignIn /> or <SignUp /> so the user never sees an unexplained bare logo
 * while Clerk's browser scripts load, if Clerk CDN fails, or when already signed in.
 */
export function ClerkAuthCard({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  const searchParams = useSearchParams();
  const [host, setHost] = useState<string | null>(null);

  useEffect(() => {
    setHost(window.location.host);
  }, []);

  const target = useMemo(
    () => safeRedirectPath(searchParams.get("redirect_url"), host),
    [searchParams, host],
  );

  return (
    <>
      <ClerkLoading>
        <div className="flex items-center gap-2 rounded-xl border bg-card/80 px-5 py-4 text-sm text-muted-foreground backdrop-blur">
          <Loader2 className="size-4 animate-spin text-primary" aria-hidden />
          Loading sign-in…
        </div>
      </ClerkLoading>
      <ClerkFailed>
        <Card className="w-full max-w-sm border-destructive/40 bg-card/80">
          <CardHeader>
            <CardTitle className="text-base">Could not load authentication</CardTitle>
            <CardDescription>
              Check your internet connection or disable script blockers for Clerk, then reload.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button onClick={() => window.location.reload()} className="flex-1">
              Reload
            </Button>
            <Button asChild variant="outline" className="flex-1">
              <Link href="/">Back home</Link>
            </Button>
          </CardContent>
        </Card>
      </ClerkFailed>
      <ClerkLoaded>
        {isLoaded && isSignedIn ? <AlreadySignedInCard target={target} /> : children}
      </ClerkLoaded>
    </>
  );
}
