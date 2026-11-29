import type { Tables } from "@/lib/database.types";
import type { Actor } from "@/lib/server/auth/types";
import { Action, Policy, type PolicyActionFn } from "./policy";

export type ConsultationRecord = Pick<
  Tables<"consultations">,
  "id" | "student_id" | "status"
>;

interface ConsultationRoles extends Record<string, boolean> {
  admin: boolean;
  student: boolean;
  owner: boolean;
}

interface ConsultationActions extends Record<string, PolicyActionFn> {
  listAll: PolicyActionFn;
  create: PolicyActionFn;
  read: PolicyActionFn;
  toggleComplete: PolicyActionFn;
  reschedule: PolicyActionFn;
  cancel: PolicyActionFn;
}

export class ConsultationPolicy extends Policy<
  ConsultationRecord,
  Actor,
  ConsultationRoles,
  ConsultationActions
> {
  get roles(): ConsultationRoles {
    return {
      admin: this.user?.role === "admin",
      student: this.user?.role === "student",
      owner:
        this.user !== undefined &&
        this.record !== undefined &&
        this.record.student_id === this.user.id,
    };
  }

  get actions(): ConsultationActions {
    return {
      listAll: Action().allow(this.is("admin")).build(),

      create: Action().allow(this.is("student")).build(),

      read: Action().allow(this.is("admin") || this.is("owner")).build(),

      toggleComplete: Action()
        .allow(this.is("student") && this.is("owner"))
        .require(() =>
          this.recordOrThrow.status === "cancelled"
            ? new Error(
                "Cannot change completion status of a cancelled consultation.",
              )
            : undefined,
        )
        .build(),

      reschedule: Action()
        .allow(this.is("student") && this.is("owner"))
        .require(() =>
          this.recordOrThrow.status !== "scheduled"
            ? new Error("Only scheduled consultations can be rescheduled.")
            : undefined,
        )
        .build(),

      cancel: Action()
        .allow(this.is("student") && this.is("owner"))
        .require(() =>
          this.recordOrThrow.status === "cancelled"
            ? new Error("Consultation is already cancelled.")
            : undefined,
        )
        .build(),
    };
  }
}
