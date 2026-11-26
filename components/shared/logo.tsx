import Link from "next/link";
import { Captions } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({
  href = "/",
  compact = false,
  className,
}: {
  href?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label="Classroom Assistant home"
      className={cn("flex items-center gap-2.5 font-display font-semibold", className)}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
        <Captions className="size-5" aria-hidden />
      </span>
      {!compact && <span className="truncate text-base">Classroom Assistant</span>}
    </Link>
  );
}
