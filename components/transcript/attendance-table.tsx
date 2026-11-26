import type { RosterRow } from "@/lib/services/attendance";
import { formatPct } from "./format";

export function AttendanceTable({ rows }: { rows: RosterRow[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Student attendance for this lecture</caption>
        <thead className="border-b border-border text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Student</th>
            <th scope="col" className="px-4 py-3 font-medium">Attendance</th>
            <th scope="col" className="px-4 py-3 font-medium">Attended</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.studentId} className="border-b border-border last:border-0">
              <td className="px-4 py-3">
                <div className="font-medium text-foreground">{r.name}</div>
                <div className="text-xs text-muted-foreground">{r.email}</div>
              </td>
              <td className="px-4 py-3 tabular-nums text-foreground">{formatPct(r.attendancePercentage)}</td>
              <td className="px-4 py-3">
                {r.attended ? (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300">Yes</span>
                ) : (
                  <span className="rounded-full bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-300">No</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
