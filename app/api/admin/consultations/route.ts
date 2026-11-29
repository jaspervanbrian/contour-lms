import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/server/auth";
import { handleApiError } from "@/lib/server/http";
import { ConsultationPolicy } from "@/lib/server/policies/consultation.policy";

export async function GET() {
  try {
    const { actor, supabase } = await requireAuth();
    new ConsultationPolicy({ user: actor }).assert("listAll");

    const { data, error } = await supabase
      .from("consultations")
      .select("*, profiles(email)")
      .order("scheduled_at", { ascending: false });

    if (error) {
      throw error;
    }

    return NextResponse.json({ consultations: data });
  } catch (error) {
    return handleApiError(error);
  }
}
