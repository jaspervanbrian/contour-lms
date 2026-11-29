import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/server/auth";
import { AppHeader } from "@/components/app-header";
import { StudentDashboard } from "@/components/student-dashboard";

async function DashboardContent() {
  const auth = await getAuthContext();
  if (!auth) {
    redirect("/auth/login");
  }

  if (auth.actor.role === "admin") {
    redirect("/admin");
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AppHeader actor={auth.actor} />
      <main className="mx-auto max-w-5xl px-6 py-10">
        <StudentDashboard />
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <DashboardContent />
    </Suspense>
  );
}
