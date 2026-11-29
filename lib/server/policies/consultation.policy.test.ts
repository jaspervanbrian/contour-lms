import { describe, expect, it } from "bun:test";
import type { Actor } from "@/lib/server/auth/types";
import {
  ConsultationPolicy,
  type ConsultationRecord,
} from "./consultation.policy";
import { InvariantFailed, PermissionDenied } from "./policy";

const admin: Actor = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "admin@contour.edu.au",
  role: "admin",
};

const studentA: Actor = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "student@contour.edu.au",
  role: "student",
};

const studentB: Actor = {
  id: "33333333-3333-4333-8333-333333333333",
  email: "alex.chen@contour.edu.au",
  role: "student",
};

const makeConsultation = (
  overrides: Partial<ConsultationRecord> = {},
): ConsultationRecord => ({
  id: "aaaa1111-1111-4111-8111-111111111111",
  student_id: studentA.id,
  status: "scheduled",
  ...overrides,
});

describe("ConsultationPolicy", () => {
  describe("listAll", () => {
    it("allows admins", () => {
      const policy = new ConsultationPolicy({ user: admin });
      expect(policy.check("listAll")).toBe(true);
      expect(() => policy.assert("listAll")).not.toThrow();
    });

    it("denies students with PermissionDenied", () => {
      const policy = new ConsultationPolicy({ user: studentA });
      expect(policy.check("listAll")).toBe(false);
      expect(() => policy.assert("listAll")).toThrow(PermissionDenied);
    });
  });

  describe("create", () => {
    it("allows students", () => {
      const policy = new ConsultationPolicy({ user: studentA });
      expect(policy.check("create")).toBe(true);
    });

    it("denies admins (read-only admin role)", () => {
      const policy = new ConsultationPolicy({ user: admin });
      expect(() => policy.assert("create")).toThrow(PermissionDenied);
    });
  });

  describe("read", () => {
    it("allows the owning student and admins, denies other students", () => {
      const record = makeConsultation();
      expect(new ConsultationPolicy({ user: studentA, record }).check("read")).toBe(true);
      expect(new ConsultationPolicy({ user: admin, record }).check("read")).toBe(true);
      expect(new ConsultationPolicy({ user: studentB, record }).check("read")).toBe(false);
    });
  });

  describe("toggleComplete", () => {
    it("allows owner when scheduled or completed", () => {
      expect(
        new ConsultationPolicy({
          user: studentA,
          record: makeConsultation({ status: "scheduled" }),
        }).check("toggleComplete"),
      ).toBe(true);

      expect(
        new ConsultationPolicy({
          user: studentA,
          record: makeConsultation({ status: "completed" }),
        }).check("toggleComplete"),
      ).toBe(true);
    });

    it("throws InvariantFailed when consultation is cancelled", () => {
      const policy = new ConsultationPolicy({
        user: studentA,
        record: makeConsultation({ status: "cancelled" }),
      });
      expect(() => policy.assert("toggleComplete")).toThrow(InvariantFailed);
    });

    it("throws PermissionDenied for non-owners and admins", () => {
      const record = makeConsultation({ status: "scheduled" });
      expect(() =>
        new ConsultationPolicy({ user: studentB, record }).assert("toggleComplete"),
      ).toThrow(PermissionDenied);
      expect(() =>
        new ConsultationPolicy({ user: admin, record }).assert("toggleComplete"),
      ).toThrow(PermissionDenied);
    });
  });

  describe("reschedule", () => {
    it("allows owner only when status is scheduled", () => {
      expect(
        new ConsultationPolicy({
          user: studentA,
          record: makeConsultation({ status: "scheduled" }),
        }).check("reschedule"),
      ).toBe(true);

      expect(() =>
        new ConsultationPolicy({
          user: studentA,
          record: makeConsultation({ status: "completed" }),
        }).assert("reschedule"),
      ).toThrow(InvariantFailed);

      expect(() =>
        new ConsultationPolicy({
          user: studentA,
          record: makeConsultation({ status: "cancelled" }),
        }).assert("reschedule"),
      ).toThrow(InvariantFailed);
    });
  });

  describe("cancel", () => {
    it("allows owner when scheduled or completed, fails invariant when already cancelled", () => {
      expect(
        new ConsultationPolicy({
          user: studentA,
          record: makeConsultation({ status: "scheduled" }),
        }).check("cancel"),
      ).toBe(true);

      expect(() =>
        new ConsultationPolicy({
          user: studentA,
          record: makeConsultation({ status: "cancelled" }),
        }).assert("cancel"),
      ).toThrow(InvariantFailed);
    });
  });
});
