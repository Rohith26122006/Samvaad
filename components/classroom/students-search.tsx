"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, SearchX } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/empty-state";
import { getInitials } from "@/components/classroom/classroom-utils";

export type StudentRow = {
  id: string;
  name: string;
  email: string;
  profileImage: string | null;
  classrooms: { id: string; name: string; joinedAt: Date }[];
};

export function StudentsSearch({ students }: { students: StudentRow[] }) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.classrooms.some((c) => c.name.toLowerCase().includes(q))
    );
  }, [students, query]);

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, email or classroom"
          aria-label="Search students"
          className="pl-9"
        />
      </div>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        {filtered.length} {filtered.length === 1 ? "student" : "students"}
      </p>

      {filtered.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No matching students"
          description="Try a different name, email or classroom."
        />
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {filtered.map((student) => (
            <li key={student.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar className="size-10">
                  <AvatarImage src={student.profileImage ?? undefined} alt="" />
                  <AvatarFallback>{getInitials(student.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate font-medium">{student.name}</p>
                  <p className="truncate text-sm text-muted-foreground">{student.email}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {student.classrooms.map((c) => (
                  <Link key={c.id} href={`/teacher/classrooms/${c.id}`}>
                    <Badge variant="secondary" className="hover:bg-secondary/70">
                      {c.name}
                    </Badge>
                  </Link>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
