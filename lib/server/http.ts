import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { ZodError, type z } from "zod";
import { UnauthenticatedError } from "@/lib/server/auth";
import { InvariantFailed, PermissionDenied } from "@/lib/server/policies/policy";

export class BadRequestError extends Error {
  constructor(message = "Invalid request.") {
    super(message);
    this.name = "BadRequestError";
  }
}

export class NotFoundError extends Error {
  constructor(message = "Resource not found.") {
    super(message);
    this.name = "NotFoundError";
  }
}

export async function parseJsonBody<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<z.infer<T>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new BadRequestError("Request body must be valid JSON.");
  }

  return schema.parse(raw);
}

export function handleApiError(error: unknown): NextResponse {
  unstable_rethrow(error);

  if (error instanceof UnauthenticatedError) {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }

  if (error instanceof PermissionDenied) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }

  if (error instanceof NotFoundError) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }

  if (error instanceof InvariantFailed) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }

  if (error instanceof BadRequestError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => ({
      field: issue.path.join(".") || "body",
      message: issue.message,
    }));
    return NextResponse.json(
      {
        error: details[0]?.message ?? "Validation failed.",
        details,
      },
      { status: 400 },
    );
  }

  console.error("[API Error]", error);
  return NextResponse.json(
    { error: "An unexpected error occurred." },
    { status: 500 },
  );
}
