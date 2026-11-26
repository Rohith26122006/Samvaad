import Link from "next/link";
import { CalendarClock, KeyRound, UserRound, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FadeIn } from "@/components/lecture/fade-in";

type Props = {
  href: string;
  name: string;
  description: string | null;
  upcomingCount: number;
  teacherName?: string;
  studentCount?: number;
  joinCode?: string;
  index?: number;
};

export function ClassroomCard({
  href,
  name,
  description,
  upcomingCount,
  teacherName,
  studentCount,
  joinCode,
  index = 0,
}: Props) {
  return (
    <FadeIn index={index} className="h-full">
      <Link
        href={href}
        className="group block h-full rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Card className="h-full transition-colors group-hover:border-primary/50">
          <CardHeader>
            <CardTitle className="truncate">{name}</CardTitle>
            <CardDescription className="line-clamp-2 min-h-10">
              {description || "No description yet."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
              {teacherName && (
                <li className="flex items-center gap-1.5">
                  <UserRound className="size-4" aria-hidden="true" />
                  {teacherName}
                </li>
              )}
              {typeof studentCount === "number" && (
                <li className="flex items-center gap-1.5">
                  <Users className="size-4" aria-hidden="true" />
                  {studentCount} {studentCount === 1 ? "student" : "students"}
                </li>
              )}
              <li className="flex items-center gap-1.5">
                <CalendarClock className="size-4" aria-hidden="true" />
                {upcomingCount} upcoming
              </li>
              {joinCode && (
                <li className="flex items-center gap-1.5 font-mono tracking-widest">
                  <KeyRound className="size-4" aria-hidden="true" />
                  <span className="sr-only">Join code:</span>
                  {joinCode}
                </li>
              )}
            </ul>
          </CardContent>
        </Card>
      </Link>
    </FadeIn>
  );
}
