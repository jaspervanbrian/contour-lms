import { z } from "zod";

const futureIsoDatetime = z.iso
  .datetime({ offset: true, message: "Must be a valid ISO-8601 datetime." })
  .refine((value) => new Date(value).getTime() > Date.now(), {
    message: "Consultation date and time must be in the future.",
  });

export const uuidSchema = z.uuid("Invalid consultation ID.");

export const createConsultationSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, "First name is required.")
    .max(100, "First name must be 100 characters or fewer."),
  lastName: z
    .string()
    .trim()
    .min(1, "Last name is required.")
    .max(100, "Last name must be 100 characters or fewer."),
  reason: z
    .string()
    .trim()
    .min(3, "Please provide a brief reason for your consultation.")
    .max(1000, "Reason must be 1000 characters or fewer."),
  scheduledAt: futureIsoDatetime,
});

export const updateConsultationSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("toggle_complete"),
  }),
  z.object({
    action: z.literal("reschedule"),
    scheduledAt: futureIsoDatetime,
  }),
  z.object({
    action: z.literal("cancel"),
  }),
]);

export type CreateConsultationInput = z.infer<typeof createConsultationSchema>;
export type UpdateConsultationInput = z.infer<typeof updateConsultationSchema>;
