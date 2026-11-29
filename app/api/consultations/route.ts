import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/server/auth";
import { handleApiError, parseJsonBody } from "@/lib/server/http";
import { ConsultationPolicy } from "@/lib/server/policies/consultation.policy";
import { createConsultationSchema } from "@/lib/server/schemas/consultation";

export async function GET() {
  try {
    const { actor, supabase } = await requireAuth();

    const { data, error } = await supabase
      .from("consultations")
      .select("*")
      .eq("student_id", actor.id)
      .order("scheduled_at", { ascending: false });

    if (error) {
      throw error;
    }

    return NextResponse.json({ consultations: data });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const { actor, supabase } = await requireAuth();
    new ConsultationPolicy({ user: actor }).assert("create");

    const input = await parseJsonBody(request, createConsultationSchema);

    const { data, error } = await supabase
      .from("consultations")
      .insert({
        student_id: actor.id,
        first_name: input.firstName,
        last_name: input.lastName,
        reason: input.reason,
        scheduled_at: input.scheduledAt,
        status: "scheduled",
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    return NextResponse.json({ consultation: data }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
