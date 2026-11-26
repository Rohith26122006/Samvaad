"use client";

import { UserButton } from "@clerk/nextjs";
import { Menu } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ShellUser } from "@/components/layout/app-shell";

export function Topbar({
  user,
  role,
  onOpenMenu,
}: {
  user: ShellUser;
  role: "STUDENT" | "TEACHER";
  onOpenMenu: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/60 sm:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onOpenMenu}
        aria-label="Open navigation menu"
      >
        <Menu />
      </Button>

      <div className="ml-auto flex items-center gap-3">
        <Badge variant="outline" className="hidden sm:inline-flex">
          {role === "STUDENT" ? "Student" : "Teacher"}
        </Badge>
        <div className="hidden text-right leading-tight sm:block">
          <p className="max-w-48 truncate text-sm font-medium">{user.name}</p>
          <p className="max-w-48 truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
        <UserButton />
      </div>
    </header>
  );
}
