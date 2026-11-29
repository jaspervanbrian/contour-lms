"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Tables } from "@/lib/database.types";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

type AdminConsultation = Tables<"consultations"> & {
  profiles: { email: string } | null;
};

type StatusFilter = "all" | "scheduled" | "completed" | "cancelled";

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function AdminConsultationsView() {
  const [consultations, setConsultations] = useState<AdminConsultation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/admin/consultations", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to load consultations.");
      }
      setConsultations(data.consultations ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load consultations.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const counts = useMemo(
    () => ({
      all: consultations.length,
      scheduled: consultations.filter((c) => c.status === "scheduled").length,
      completed: consultations.filter((c) => c.status === "completed").length,
      cancelled: consultations.filter((c) => c.status === "cancelled").length,
    }),
    [consultations],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return consultations.filter((c) => {
      if (filter !== "all" && c.status !== filter) return false;
      if (!q) return true;
      const haystack = [
        c.first_name,
        c.last_name,
        c.profiles?.email ?? "",
        c.reason,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [consultations, filter, query]);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-medium uppercase tracking-widest text-yellow-600 dark:text-yellow-400">
          Administrator View &middot; Read-Only
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
          All System Consultations
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Oversight across all student consultation bookings in the system.
        </p>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="border border-border bg-card p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Total
          </p>
          <p className="mt-1 text-2xl font-semibold">{counts.all}</p>
        </div>
        <div className="border border-border bg-card p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Scheduled
          </p>
          <p className="mt-1 text-2xl font-semibold text-yellow-600 dark:text-yellow-400">
            {counts.scheduled}
          </p>
        </div>
        <div className="border border-border bg-card p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Completed
          </p>
          <p className="mt-1 text-2xl font-semibold">{counts.completed}</p>
        </div>
        <div className="border border-border bg-card p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Cancelled
          </p>
          <p className="mt-1 text-2xl font-semibold text-muted-foreground">
            {counts.cancelled}
          </p>
        </div>
      </div>

      {/* Filter & Search bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by student, email, or reason..."
            className="pl-9"
          />
        </div>

        <div className="flex items-center gap-1">
          {(["all", "scheduled", "completed", "cancelled"] as const).map(
            (tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-2.5 py-1 text-xs capitalize transition-colors ${
                  filter === tab
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab} ({counts[tab]})
              </button>
            ),
          )}
        </div>
      </div>

      {/* Read-only table */}
      {loading ? (
        <p className="py-8 text-sm text-muted-foreground">
          Loading consultations...
        </p>
      ) : error ? (
        <p className="py-8 text-sm font-medium text-yellow-600 dark:text-yellow-400">
          {error}
        </p>
      ) : filtered.length === 0 ? (
        <div className="border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No consultations match your current filter.
        </div>
      ) : (
        <div className="overflow-x-auto border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-secondary text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Student</th>
                <th className="px-4 py-3 font-medium">Account Email</th>
                <th className="px-4 py-3 font-medium">Reason</th>
                <th className="px-4 py-3 font-medium">Scheduled</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((c) => {
                const isScheduled = c.status === "scheduled";
                const isCancelled = c.status === "cancelled";

                return (
                  <tr
                    key={c.id}
                    className={isCancelled ? "opacity-60" : undefined}
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-medium">
                      <span className={isCancelled ? "line-through" : ""}>
                        {c.first_name} {c.last_name}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                      {c.profiles?.email ?? "—"}
                    </td>
                    <td className="max-w-md px-4 py-3 text-muted-foreground">
                      {c.reason}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                      {formatDateTime(c.scheduled_at)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`border border-border px-2 py-0.5 text-[11px] uppercase tracking-wider ${
                          isScheduled
                            ? "font-medium text-yellow-600 dark:text-yellow-400"
                            : isCancelled
                              ? "text-muted-foreground"
                              : "font-medium text-foreground"
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
