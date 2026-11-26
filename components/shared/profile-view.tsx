import type { User } from "@prisma/client";
import { UserProfile } from "@clerk/nextjs";
import { PageHeader } from "@/components/shared/page-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getInitials } from "@/lib/utils";

export function ProfileView({ user }: { user: User }) {
  const memberSince = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(
    user.createdAt,
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Profile" description="Your account details and sign-in security." />

      <Card>
        <CardContent className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <Avatar className="size-16">
            {user.profileImage && <AvatarImage src={user.profileImage} alt="" />}
            <AvatarFallback className="text-lg">{getInitials(user.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-xl font-semibold">{user.name}</h2>
              <Badge>{user.role === "STUDENT" ? "Student" : "Teacher"}</Badge>
            </div>
            <p className="truncate text-sm text-muted-foreground">{user.email}</p>
            <p className="text-xs text-muted-foreground">Member since {memberSince}</p>
          </div>
        </CardContent>
      </Card>

      <section aria-label="Account management" className="overflow-x-auto">
        <UserProfile
          routing="hash"
          appearance={{
            elements: {
              rootBox: "w-full",
              cardBox: "w-full max-w-full shadow-none border border-border",
            },
          }}
        />
      </section>
    </div>
  );
}
