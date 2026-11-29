import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/server/auth";
import { handleApiError } from "@/lib/server/http";

export async function GET() {
  try {
    const { actor } = await requireAuth();
    return NextResponse.json({ actor });
  } catch (error) {
    return handleApiError(error);
  }
}
