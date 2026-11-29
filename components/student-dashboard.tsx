"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Tables } from "@/lib/database.types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar, Check, Clock, RotateCcw, X } from "lucide-react";

type Consultation = Tables<"consultations">;
type StatusFilter = "all" | "scheduled" | "completed" | "cancelled";

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function StudentDashboard() {
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>("all");

  // Booking form state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [reason, setReason] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [booking, setBooking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState<string | null>(null);

  // Per-row action state
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [rescheduleValue, setRescheduleValue] = useState("");
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadConsultations = useCallback(async () => {
    setListError(null);
    try {
      const res = await fetch("/api/consultations", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to load consultations.");
      }
      setConsultations(data.consultations ?? []);
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : "Failed to load consultations.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConsultations();
  }, [loadConsultations]);

  const counts = useMemo(() => {
    return {
      all: consultations.length,
      scheduled: consultations.filter((c) => c.status === "scheduled").length,
      completed: consultations.filter((c) => c.status === "completed").length,
      cancelled: consultations.filter((c) => c.status === "cancelled").length,
    };
  }, [consultations]);

  const filtered = useMemo(() => {
    if (filter === "all") return consultations;
    return consultations.filter((c) => c.status === filter);
  }, [consultations, filter]);

  async function handleBook(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBooking(true);
    setBookingError(null);
    setBookingSuccess(null);

    try {
      const isoDate = scheduledAt ? new Date(scheduledAt).toISOString() : "";
      const res = await fetch("/api/consultations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          reason,
          scheduledAt: isoDate,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Could not book consultation.");
      }

      setConsultations((prev) => [data.consultation, ...prev]);
      setFirstName("");
      setLastName("");
      setReason("");
      setScheduledAt("");
      setBookingSuccess("Consultation booked.");
    } catch (err) {
      setBookingError(
        err instanceof Error ? err.message : "Could not book consultation.",
      );
    } finally {
      setBooking(false);
    }
  }

  async function patchConsultation(
    id: string,
    payload:
      | { action: "toggle_complete" }
      | { action: "reschedule"; scheduledAt: string }
      | { action: "cancel" },
  ) {
    setBusyId(id);
    setActionError(null);

    try {
      const res = await fetch(`/api/consultations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Could not update consultation.");
      }

      setConsultations((prev) =>
        prev.map((item) => (item.id === id ? data.consultation : item)),
      );
      setRescheduleId(null);
      setConfirmCancelId(null);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not update consultation.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-10">
      <div>
        <p className="text-xs font-medium uppercase tracking-widest text-yellow-600 dark:text-yellow-400">
          Student Dashboard
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
          My Consultations
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Book new sessions, track completion, and reschedule or cancel upcoming
          bookings.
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

      {/* Main layout: Booking form + Consultations list */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Booking form */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-xl">Book a Consultation</CardTitle>
            <CardDescription>
              Choose a future date and describe what you&apos;d like to cover.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleBook} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="firstName">First Name</Label>
                  <Input
                    id="firstName"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Maya"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lastName">Last Name</Label>
                  <Input
                    id="lastName"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Patel"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="scheduledAt">Date &amp; Time</Label>
                <Input
                  id="scheduledAt"
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reason">Reason for Consultation</Label>
                <textarea
                  id="reason"
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g., VCE Methods — Integration review"
                  required
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>

              {bookingError && (
                <p className="text-sm font-medium text-yellow-600 dark:text-yellow-400">
                  {bookingError}
                </p>
              )}
              {bookingSuccess && (
                <p className="text-sm text-muted-foreground">
                  {bookingSuccess}
                </p>
              )}

              <Button type="submit" className="w-full" disabled={booking}>
                {booking ? "Booking..." : "Book Consultation"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Consultations list */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <h2 className="text-lg font-semibold">Your Bookings</h2>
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

          {actionError && (
            <p className="border border-border bg-secondary px-3 py-2 text-sm font-medium text-yellow-600 dark:text-yellow-400">
              {actionError}
            </p>
          )}

          {loading ? (
            <p className="py-8 text-sm text-muted-foreground">
              Loading consultations...
            </p>
          ) : listError ? (
            <p className="py-8 text-sm font-medium text-yellow-600 dark:text-yellow-400">
              {listError}
            </p>
          ) : filtered.length === 0 ? (
            <div className="border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              No consultations in this view yet.
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((c) => {
                const isBusy = busyId === c.id;
                const isCancelled = c.status === "cancelled";
                const isCompleted = c.status === "completed";
                const isScheduled = c.status === "scheduled";

                return (
                  <div
                    key={c.id}
                    className={`border border-border bg-card p-4 transition-colors ${
                      isCancelled ? "opacity-60" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-medium ${
                              isCancelled ? "line-through" : ""
                            }`}
                          >
                            {c.first_name} {c.last_name}
                          </span>
                          <span
                            className={`border border-border px-2 py-0.5 text-[11px] uppercase tracking-wider ${
                              isScheduled
                                ? "font-medium text-yellow-600 dark:text-yellow-400"
                                : isCompleted
                                  ? "font-medium text-foreground"
                                  : "text-muted-foreground"
                            }`}
                          >
                            {c.status}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {c.reason}
                        </p>
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Calendar className="h-3.5 w-3.5" />
                          {formatDateTime(c.scheduled_at)}
                        </p>
                      </div>
                    </div>

                    {/* Inline Reschedule Editor */}
                    {rescheduleId === c.id && (
                      <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-border pt-3">
                        <div className="flex-1 space-y-1">
                          <Label
                            htmlFor={`reschedule-${c.id}`}
                            className="text-xs"
                          >
                            New Date &amp; Time
                          </Label>
                          <Input
                            id={`reschedule-${c.id}`}
                            type="datetime-local"
                            value={rescheduleValue}
                            onChange={(e) => setRescheduleValue(e.target.value)}
                          />
                        </div>
                        <Button
                          size="sm"
                          disabled={isBusy || !rescheduleValue}
                          onClick={() =>
                            patchConsultation(c.id, {
                              action: "reschedule",
                              scheduledAt: new Date(
                                rescheduleValue,
                              ).toISOString(),
                            })
                          }
                        >
                          Save
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => setRescheduleId(null)}
                        >
                          Dismiss
                        </Button>
                      </div>
                    )}

                    {/* Action buttons */}
                    {!isCancelled && (
                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                        <Button
                          size="sm"
                          variant={isCompleted ? "secondary" : "outline"}
                          disabled={isBusy}
                          onClick={() =>
                            patchConsultation(c.id, {
                              action: "toggle_complete",
                            })
                          }
                        >
                          {isCompleted ? (
                            <>
                              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                              Mark Incomplete
                            </>
                          ) : (
                            <>
                              <Check className="mr-1.5 h-3.5 w-3.5" />
                              Mark Complete
                            </>
                          )}
                        </Button>

                        {isScheduled && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => {
                              setConfirmCancelId(null);
                              setRescheduleId(c.id);
                              setRescheduleValue(
                                toDatetimeLocalValue(c.scheduled_at),
                              );
                            }}
                          >
                            <Clock className="mr-1.5 h-3.5 w-3.5" />
                            Reschedule
                          </Button>
                        )}

                        {confirmCancelId === c.id ? (
                          <div className="ml-auto flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">
                              Cancel booking?
                            </span>
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={isBusy}
                              onClick={() =>
                                patchConsultation(c.id, { action: "cancel" })
                              }
                            >
                              Confirm
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={isBusy}
                              onClick={() => setConfirmCancelId(null)}
                            >
                              Keep
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="ml-auto text-muted-foreground hover:text-foreground"
                            disabled={isBusy}
                            onClick={() => {
                              setRescheduleId(null);
                              setConfirmCancelId(c.id);
                            }}
                          >
                            <X className="mr-1 h-3.5 w-3.5" />
                            Cancel
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
