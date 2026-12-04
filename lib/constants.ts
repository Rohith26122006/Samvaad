export const APP_NAME = "Classroom Assistant";

/** Minimum presence ratio (secondsPresent / lecture duration) to count as attended. */
export const ATTENDANCE_THRESHOLD = 0.7;

/**
 * Icons are lucide icon NAMES (strings) so nav arrays can cross the
 * server -> client boundary. Resolved to components in components/layout/nav-icon.tsx.
 */
export type NavIconName =
  | "LayoutDashboard"
  | "School"
  | "CalendarClock"
  | "Radio"
  | "History"
  | "Trophy"
  | "User"
  | "Settings"
  | "Users"
  | "ClipboardCheck"
  | "Hand";

export type NavItem = { label: string; href: string; icon: NavIconName };

export const STUDENT_NAV: NavItem[] = [
  { label: "Dashboard", href: "/student/dashboard", icon: "LayoutDashboard" },
  { label: "Classrooms", href: "/student/classrooms", icon: "School" },
  { label: "Upcoming", href: "/student/lectures", icon: "CalendarClock" },
  { label: "Live", href: "/student/live", icon: "Radio" },
  { label: "History", href: "/student/history", icon: "History" },
  { label: "Achievements", href: "/student/achievements", icon: "Trophy" },
  { label: "Profile", href: "/student/profile", icon: "User" },
  { label: "Settings", href: "/student/settings", icon: "Settings" },
];

export const TEACHER_NAV: NavItem[] = [
  { label: "Dashboard", href: "/teacher/dashboard", icon: "LayoutDashboard" },
  { label: "Classrooms", href: "/teacher/classrooms", icon: "School" },
  { label: "Lectures", href: "/teacher/lectures", icon: "CalendarClock" },
  { label: "Go Live", href: "/teacher/live", icon: "Radio" },
  { label: "Students", href: "/teacher/students", icon: "Users" },
  { label: "History", href: "/teacher/history", icon: "History" },
  { label: "Attendance", href: "/teacher/attendance", icon: "ClipboardCheck" },
  { label: "Sign trainer", href: "/tools/sign-trainer", icon: "Hand" },
  { label: "Profile", href: "/teacher/profile", icon: "User" },
  { label: "Settings", href: "/teacher/settings", icon: "Settings" },
];

export const ROLE_HOME = {
  STUDENT: "/student/dashboard",
  TEACHER: "/teacher/dashboard",
} as const;
