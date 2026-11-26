import { Logo } from "@/components/shared/logo";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-10">
      <div aria-hidden className="bg-grid pointer-events-none absolute inset-x-0 top-0 h-96" />
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[-120px] h-80 w-[560px] -translate-x-1/2 rounded-full bg-glow/20 blur-[110px]"
      />
      <div className="relative z-10">
        <Logo />
      </div>
      <div className="relative z-10">{children}</div>
    </div>
  );
}
