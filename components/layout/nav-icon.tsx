import {
  CalendarClock,
  ClipboardCheck,
  Hand,
  History,
  LayoutDashboard,
  Radio,
  School,
  Settings,
  Trophy,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { NavIconName } from "@/lib/constants";

const ICONS: Record<NavIconName, LucideIcon> = {
  LayoutDashboard,
  School,
  CalendarClock,
  Radio,
  History,
  Trophy,
  User,
  Settings,
  Users,
  ClipboardCheck,
  Hand,
};

export function NavIcon({ name, className }: { name: NavIconName; className?: string }) {
  const Icon = ICONS[name];
  return <Icon className={className} aria-hidden="true" />;
}
