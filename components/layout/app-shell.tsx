"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { STUDENT_NAV, TEACHER_NAV } from "@/lib/constants";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { MobileNav } from "@/components/layout/mobile-nav";

export type ShellUser = { name: string; email: string; profileImage: string | null };

const STORAGE_KEY = "ca:sidebar-collapsed";

export function AppShell({
  role,
  user,
  children,
}: {
  role: "STUDENT" | "TEACHER";
  user: ShellUser;
  children: React.ReactNode;
}) {
  const nav = role === "STUDENT" ? STUDENT_NAV : TEACHER_NAV;
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Keep Clerk's short-lived session token fresh while a lecture or dashboard tab is open.
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    const refresh = () => {
      if (document.visibilityState === "visible") {
        void getToken({ skipCache: true }).catch(() => undefined);
      }
    };
    const id = window.setInterval(refresh, 40_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [isLoaded, isSignedIn, getToken]);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(STORAGE_KEY) === "1");
    } catch {
      /* storage unavailable */
    }
  }, []);

  const toggle = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  return (
    <TooltipProvider delayDuration={150}>
      <a
        href="#main-content"
        className="sr-only z-[100] rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to main content
      </a>
      <div className="flex min-h-dvh">
        <Sidebar nav={nav} role={role} collapsed={collapsed} onToggle={toggle} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar user={user} role={role} onOpenMenu={() => setMobileOpen(true)} />
          <main id="main-content" tabIndex={-1} className="flex-1 px-4 py-6 outline-none sm:px-6 lg:px-8">
            <div className="mx-auto w-full max-w-7xl">{children}</div>
          </main>
        </div>
      </div>
      <MobileNav nav={nav} role={role} open={mobileOpen} onOpenChange={setMobileOpen} />
    </TooltipProvider>
  );
}
