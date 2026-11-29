import Link from "next/link";
import type { Actor } from "@/lib/server/auth/types";
import { LogoutButton } from "@/components/logout-button";
import { ThemeSwitcher } from "@/components/theme-switcher";

interface AppHeaderProps {
  actor: Actor;
}

export function AppHeader({ actor }: AppHeaderProps) {
  const isAdmin = actor.role === "admin";

  return (
    <header className="w-full border-b border-border bg-background">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
        <div className="flex items-center gap-6">
          <Link
            href={isAdmin ? "/admin" : "/dashboard"}
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            Contour{" "}
            <span className="text-yellow-600 dark:text-yellow-400">LMS</span>
          </Link>

          <nav className="flex items-center gap-4 text-sm">
            {isAdmin ? (
              <Link
                href="/admin"
                className="font-medium text-foreground underline underline-offset-4"
              >
                All Consultations
              </Link>
            ) : (
              <Link
                href="/dashboard"
                className="font-medium text-foreground underline underline-offset-4"
              >
                My Consultations
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 text-sm sm:flex">
            <span className="text-muted-foreground">{actor.email}</span>
            <span
              className={
                isAdmin
                  ? "border border-border px-2 py-0.5 text-xs font-medium uppercase tracking-wider text-yellow-600 dark:text-yellow-400"
                  : "border border-border px-2 py-0.5 text-xs font-medium uppercase tracking-wider text-muted-foreground"
              }
            >
              {actor.role}
            </span>
          </div>
          <ThemeSwitcher />
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
