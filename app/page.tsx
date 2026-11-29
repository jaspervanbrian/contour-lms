import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/server/auth";
import { Button } from "@/components/ui/button";
import { ThemeSwitcher } from "@/components/theme-switcher";

async function HomeContent() {
  const auth = await getAuthContext();
  if (auth) {
    redirect(auth.actor.role === "admin" ? "/admin" : "/dashboard");
  }

  return (
    <main className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="w-full border-b border-border">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <span className="text-lg font-semibold tracking-tight">
            Contour{" "}
            <span className="text-yellow-600 dark:text-yellow-400">LMS</span>
          </span>
          <div className="flex items-center gap-3">
            <ThemeSwitcher />
            <Button asChild variant="ghost" size="sm">
              <Link href="/auth/login">Sign in</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/auth/sign-up">Sign up</Link>
            </Button>
          </div>
        </div>
      </header>

      <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 py-24">
        <p className="text-xs font-medium uppercase tracking-widest text-yellow-600 dark:text-yellow-400">
          Student Consultation Portal
        </p>
        <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
          Book and manage your academic consultations in one place.
        </h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground">
          Schedule one-on-one consultations, track completed sessions, and
          reschedule or cancel anytime. Administrators have full read-only
          oversight across the platform.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button asChild size="lg">
            <Link href="/auth/login">Sign in to your account</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/auth/sign-up">Create student account</Link>
          </Button>
        </div>
      </section>

      <footer className="w-full border-t border-border py-6 text-center text-xs text-muted-foreground">
        Contour Mini-LMS &middot; Built with Next.js, TypeScript &amp; Supabase
      </footer>
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <HomeContent />
    </Suspense>
  );
}
