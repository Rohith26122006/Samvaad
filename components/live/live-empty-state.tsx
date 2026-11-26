import type { ReactNode } from "react";

export function LiveEmptyState({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-14 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-white/5 text-zinc-300">{icon}</div>
      <h2 className="text-lg font-semibold text-zinc-100">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-zinc-400">{description}</p>
    </div>
  );
}
