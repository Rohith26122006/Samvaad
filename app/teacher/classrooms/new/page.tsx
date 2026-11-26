import { requireRole } from "@/lib/auth";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { ClassroomForm } from "@/components/classroom/classroom-form";

export default async function NewClassroomPage() {
  await requireRole("TEACHER");
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="New classroom"
        description="A unique join code is generated automatically when you create it."
      />
      <Card>
        <CardContent className="pt-6">
          <ClassroomForm mode="create" />
        </CardContent>
      </Card>
    </div>
  );
}
