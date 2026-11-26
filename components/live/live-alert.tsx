import { AlertTriangle, Info } from "lucide-react";
import { cn } from "@/lib/utils";

export function LiveAlert({
  children,
  tone = "error",
}: {
  children: React.ReactNode;
  tone?: "error" | "warning" | "info";
}) {
  const Icon = tone === "info" ? Info : AlertTriangle;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-xl border px-4 py-3 text-sm",
        tone === "error" && "border-red-400/40 bg-red-500/10 text-red-200",
        tone === "warning" && "border-amber-400/40 bg-amber-500/10 text-amber-200",
        tone === "info" && "border-sky-400/40 bg-sky-500/10 text-sky-200",
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
