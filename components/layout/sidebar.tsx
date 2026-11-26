"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import type { NavItem } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/shared/logo";
import { NavIcon } from "@/components/layout/nav-icon";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

function NavLink({ item, collapsed, active }: { item: NavItem; collapsed: boolean; active: boolean }) {
  const link = (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? item.label : undefined}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
        "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        active && "bg-sidebar-accent text-sidebar-accent-foreground",
        collapsed && "justify-center px-0",
      )}
    >
      <NavIcon name={item.icon} className={cn("size-5 shrink-0", active && "text-sidebar-primary")} />
      {!collapsed && <span className="truncate">{item.label}</span>}
    </Link>
  );

  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{item.label}</TooltipContent>
    </Tooltip>
  );
}

export function Sidebar({
  nav,
  role,
  collapsed,
  onToggle,
}: {
  nav: NavItem[];
  role: "STUDENT" | "TEACHER";
  collapsed: boolean;
  onToggle: () => void;
}) {
  const pathname = usePathname();
  const isAccount = (i: NavItem) => /\/(profile|settings)$/.test(i.href);
  const primary = nav.filter((i) => !isAccount(i));
  const secondary = nav.filter(isAccount);

  return (
    <aside
      aria-label="Sidebar"
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-200 lg:flex",
        collapsed ? "w-[72px]" : "w-64",
      )}
    >
      <div className={cn("flex h-16 items-center border-b border-sidebar-border px-4", collapsed && "justify-center px-0")}>
        <Logo compact={collapsed} href={role === "STUDENT" ? "/student/dashboard" : "/teacher/dashboard"} />
      </div>

      <nav aria-label={role === "STUDENT" ? "Student navigation" : "Teacher navigation"} className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
        {primary.map((item) => (
          <NavLink key={item.href} item={item} collapsed={collapsed} active={isActivePath(pathname, item.href)} />
        ))}
        <div className="mt-auto flex flex-col gap-1 border-t border-sidebar-border pt-3">
          {secondary.map((item) => (
            <NavLink key={item.href} item={item} collapsed={collapsed} active={isActivePath(pathname, item.href)} />
          ))}
        </div>
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          className={cn(
            "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            collapsed && "justify-center px-0",
          )}
        >
          {collapsed ? <PanelLeftOpen className="size-5" aria-hidden /> : <PanelLeftClose className="size-5" aria-hidden />}
          {!collapsed && <span>Collapse</span>}
        </button>
      </div>
    </aside>
  );
}
