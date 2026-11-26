import { History } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getLectureHistoryForTeacher } from "@/lib/services/transcripts";
import { HistoryList } from "@/components/transcript/history-list";
import { EmptyPanel, PageIntro } from "@/components/transcript/page-intro";

export const dynamic = "force-dynamic";

export default async function TeacherHistoryPage() {
  const user = await requireRole("TEACHER");
  const items = await getLectureHistoryForTeacher(user.id);

  return (
    <div>
      <PageIntro
        title="Lecture history"
        description="Completed lectures from your classrooms, with transcripts and attendance."
      />
      {items.length === 0 ? (
        <EmptyPanel
          icon={History}
          title="No completed lectures yet"
          description="Lectures you finish will appear here with their transcript and attendance summary."
        />
      ) : (
        <HistoryList items={items} basePath="/teacher/history" variant="teacher" />
      )}
    </div>
  );
}
