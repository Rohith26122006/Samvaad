import Link from "next/link";
import { ExternalLink, MoonStar, ShieldCheck, UserRound } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function SettingsView({
  role,
  profileHref,
}: {
  role: "STUDENT" | "TEACHER";
  profileHref: string;
}) {
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Appearance and account preferences." />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MoonStar className="size-5 text-primary" aria-hidden /> Theme
            </CardTitle>
            <CardDescription>
              Classroom Assistant uses a dark theme with high-contrast captions so lectures stay easy
              to read. A light theme isn&apos;t available yet.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserRound className="size-5 text-primary" aria-hidden /> Account
            </CardTitle>
            <CardDescription>
              Update your name, photo, email, password and connected accounts.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link href={profileHref}>
                Manage account <ExternalLink aria-hidden />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-primary" aria-hidden /> Role
            </CardTitle>
            <CardDescription>
              You&apos;re signed in as a {role === "STUDENT" ? "student" : "teacher"}. Your role is set
              when you create your account and can&apos;t be changed afterwards.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}
