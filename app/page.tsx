import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import {
  ArrowRight,
  Captions,
  Hand,
  ScrollText,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/shared/logo";
import { FadeIn } from "@/components/shared/fade-in";

const FEATURES = [
  {
    icon: Captions,
    title: "Live captions",
    body: "Teacher speech becomes high-contrast captions on every student's screen in real time.",
  },
  {
    icon: Hand,
    title: "Sign-ready by design",
    body: "Captions carry a source tag, so sign-language recognition can plug into the same live stream.",
  },
  {
    icon: ScrollText,
    title: "Searchable transcripts",
    body: "Every lecture is saved. Review it later or download the full transcript.",
  },
  {
    icon: Users,
    title: "Classrooms & attendance",
    body: "Join with a code. Presence is tracked automatically while students follow along.",
  },
  {
    icon: Trophy,
    title: "Achievements",
    body: "Earn XP, build streaks and unlock badges for showing up and staying engaged.",
  },
  {
    icon: Zap,
    title: "Fast and private",
    body: "Short-lived tokens, role-based access and per-classroom channels keep lectures secure.",
  },
];

const STEPS = [
  { n: "01", title: "Create or join a classroom", body: "Teachers create a classroom and share a join code." },
  { n: "02", title: "Go live", body: "The teacher starts a lecture and speaks. Captions stream instantly." },
  { n: "03", title: "Review and level up", body: "Transcripts, attendance and XP are ready when the lecture ends." },
];

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const { userId } = await auth();
  const signedIn = Boolean(userId);

  return (
    <div className="relative min-h-dvh overflow-x-hidden">
      <div aria-hidden className="bg-grid pointer-events-none absolute inset-x-0 top-0 h-[560px]" />
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[-160px] h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-glow/25 blur-[120px]"
      />

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <nav aria-label="Primary" className="flex items-center gap-2">
          {signedIn ? (
            <Button asChild size="sm">
              <Link href="/onboarding">Open app</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/sign-in">Sign in</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/sign-up">Get started</Link>
              </Button>
            </>
          )}
        </nav>
      </header>

      <main className="relative z-10">
        <section className="mx-auto max-w-6xl px-4 pb-20 pt-14 sm:px-6 sm:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <FadeIn>
              <span className="inline-flex items-center gap-2 rounded-full border bg-card/60 px-3 py-1 text-xs font-medium text-muted-foreground">
                <span className="size-1.5 rounded-full bg-primary" aria-hidden />
                Accessibility-first classroom platform
              </span>
            </FadeIn>
            <FadeIn delay={0.05}>
              <h1 className="mt-6 text-4xl font-bold leading-[1.05] sm:text-6xl">
                Every word of the lecture,{" "}
                <span className="text-gradient">on every screen.</span>
              </h1>
            </FadeIn>
            <FadeIn delay={0.1}>
              <p className="mx-auto mt-6 max-w-xl text-base text-muted-foreground sm:text-lg">
                Classroom Assistant turns your teacher&apos;s voice into live captions, keeps
                transcripts, tracks attendance and rewards consistency, so no student misses out.
              </p>
            </FadeIn>
            <FadeIn delay={0.15}>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Button asChild size="lg">
                  <Link href={signedIn ? "/onboarding" : "/sign-up"}>
                    {signedIn ? "Go to your dashboard" : "Create your free account"}
                    <ArrowRight />
                  </Link>
                </Button>
                {!signedIn && (
                  <Button asChild size="lg" variant="outline">
                    <Link href="/sign-in">I already have an account</Link>
                  </Button>
                )}
              </div>
            </FadeIn>
          </div>

          <FadeIn delay={0.2} className="mx-auto mt-14 max-w-3xl">
            <div
              aria-hidden
              className="caption-surface overflow-hidden rounded-2xl border shadow-2xl shadow-glow/10"
            >
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-xs text-caption-muted">
                <span className="flex items-center gap-2">
                  <span className="size-2 animate-pulse rounded-full bg-destructive" />
                  LIVE · Biology 101 (illustration)
                </span>
                <span>Captions</span>
              </div>
              <div className="space-y-3 p-5 text-lg sm:p-7 sm:text-2xl">
                <p className="text-caption-muted">Welcome back, everyone. Last time we covered cell structure.</p>
                <p>
                  Today we&apos;ll look at how plants turn light into{" "}
                  <span className="text-caption-accent">chemical energy</span>.
                </p>
              </div>
            </div>
          </FadeIn>
        </section>

        <section aria-labelledby="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 id="features" className="text-center text-3xl font-semibold">
            Built for understanding
          </h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <li key={f.title}>
                <FadeIn delay={i * 0.04} className="h-full">
                  <div className="h-full rounded-xl border bg-card p-5 transition-colors hover:border-primary/40">
                    <div className="mb-4 inline-flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <f.icon className="size-5" aria-hidden />
                    </div>
                    <h3 className="text-lg font-semibold">{f.title}</h3>
                    <p className="mt-1.5 text-sm text-muted-foreground">{f.body}</p>
                  </div>
                </FadeIn>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="how" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 id="how" className="text-center text-3xl font-semibold">
            How it works
          </h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n} className="rounded-xl border bg-card/60 p-5">
                <span className="font-display text-sm font-semibold text-primary">{s.n}</span>
                <h3 className="mt-2 text-lg font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto max-w-4xl px-4 pb-24 pt-8 text-center sm:px-6">
          <div className="rounded-2xl border bg-gradient-to-b from-card to-background p-10">
            <h2 className="text-3xl font-semibold">Ready for your first live lecture?</h2>
            <p className="mx-auto mt-3 max-w-md text-muted-foreground">
              Set up takes a minute. Pick your role and you&apos;re in.
            </p>
            <Button asChild size="lg" className="mt-6">
              <Link href={signedIn ? "/onboarding" : "/sign-up"}>
                {signedIn ? "Open dashboard" : "Get started"}
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t py-6 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} Classroom Assistant
      </footer>
    </div>
  );
}
