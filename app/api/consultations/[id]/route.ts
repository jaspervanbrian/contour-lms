import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/server/auth";
import {
  BadRequestError,
  handleApiError,
  NotFoundError,
  parseJsonBody,
} from "@/lib/server/http";
import { ConsultationPolicy } from "@/lib/server/policies/consultation.policy";
import {
  updateConsultationSchema,
  uuidSchema,
} from "@/lib/server/schemas/consultation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { actor, supabase } = await requireAuth();

    const { id: rawId } = await context.params;
    const parsedId = uuidSchema.safeParse(rawId);
    if (!parsedId.success) {
      throw new BadRequestError("Invalid consultation ID.");
    }
    const id = parsedId.data;

    const input = await parseJsonBody(request, updateConsultationSchema);

    const { data: existing, error: fetchError } = await supabase
      .from("consultations")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      throw fetchError;
    }

    if (!existing) {
      throw new NotFoundError("Consultation not found.");
    }

    const policy = new ConsultationPolicy({ user: actor, record: existing });

    let updatePayload: {
      status?: "scheduled" | "completed" | "cancelled";
      scheduled_at?: string;
      cancelled_at?: string | null;
    };

    switch (input.action) {
      case "toggle_complete": {
        policy.assert("toggleComplete");
        const nextStatus =
          existing.status === "completed" ? "scheduled" : "completed";
        updatePayload = { status: nextStatus, cancelled_at: null };
        break;
      }

      case "reschedule": {
        policy.assert("reschedule");
        updatePayload = { scheduled_at: input.scheduledAt };
        break;
      }

      case "cancel": {
        policy.assert("cancel");
        updatePayload = {
          status: "cancelled",
          cancelled_at: new Date().toISOString(),
        };
        break;
      }
    }

    const { data: updated, error: updateError } = await supabase
      .from("consultations")
      .update(updatePayload)
      .eq("id", id)
      .eq("student_id", actor.id)
      .select()
      .single();

    if (updateError) {
      throw updateError;
    }

    return NextResponse.json({ consultation: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
