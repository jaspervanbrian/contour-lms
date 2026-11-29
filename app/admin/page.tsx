import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/server/auth";
import { ConsultationPolicy } from "@/lib/server/policies/consultation.policy";
import { AppHeader } from "@/components/app-header";
import { AdminConsultationsView } from "@/components/admin-consultations-view";

async function AdminContent() {
  const auth = await getAuthContext();
  if (!auth) {
    redirect("/auth/login");
  }

  const policy = new ConsultationPolicy({ user: auth.actor });
  if (!policy.check("listAll")) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AppHeader actor={auth.actor} />
      <main className="mx-auto max-w-5xl px-6 py-10">
        <AdminConsultationsView />
      </main>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <AdminContent />
    </Suspense>
  );
}
