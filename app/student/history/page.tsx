import { History } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getLectureHistoryForStudent } from "@/lib/services/transcripts";
import { HistoryList } from "@/components/transcript/history-list";
import { EmptyPanel, PageIntro } from "@/components/transcript/page-intro";

export const dynamic = "force-dynamic";

export default async function StudentHistoryPage() {
  const user = await requireRole("STUDENT");
  const items = await getLectureHistoryForStudent(user.id);

  return (
    <div>
      <PageIntro
        title="Lecture history"
        description="Completed lectures from your classrooms, with transcripts you can search and download."
      />
      {items.length === 0 ? (
        <EmptyPanel
          icon={History}
          title="No completed lectures yet"
          description="Once a lecture you were enrolled in finishes, it will show up here with its transcript."
        />
      ) : (
        <HistoryList items={items} basePath="/student/history" variant="student" />
      )}
    </div>
  );
}
