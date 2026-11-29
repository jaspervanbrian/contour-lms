# ADR 003: REST API Route Handlers & Zod Validation over Server Actions

- **Status:** Accepted
- **Date:** 2026-11-30

## Context

Next.js App Router supports both Server Actions and REST API Route Handlers (`app/api/**/route.ts`). The assessment explicitly prefers APIs over Server Actions, and TypeScript static types are erased at runtime—meaning unvalidated JSON payloads can silently bypass type checks.

## Decision

1. **Use REST Route Handlers (`app/api/**`) for all application reads and mutations:**
   - `GET /api/me` — returns the authenticated `Actor`.
   - `GET /api/consultations` — lists the authenticated student's consultations.
   - `POST /api/consultations` — books a new consultation (`student_id` always derived server-side from `actor.id`).
   - `PATCH /api/consultations/[id]` — performs explicit state transitions via a discriminated union (`toggle_complete` | `reschedule` | `cancel`).
   - `GET /api/admin/consultations` — returns all consultations across all students (Admin-only).
2. **Validate all incoming payloads and route parameters at runtime using Zod v4** (`lib/server/schemas/consultation.ts`), stripping unknown fields to prevent mass assignment.
3. **Centralize HTTP error mapping** (`lib/server/http.ts`):
   - `UnauthenticatedError` → `401`
   - `PermissionDenied` → `403`
   - `NotFoundError` → `404`
   - `InvariantFailed` → `409`
   - `ZodError` / malformed JSON → `400`
   - Unexpected errors → `500` (sanitized response, logged server-side; internal Next.js signals re-thrown via `unstable_rethrow`).
4. **Exempt `/api/*` from HTML login redirects in `lib/supabase/proxy.ts`** so unauthenticated API callers receive JSON `401` rather than an HTML `307` redirect.

## Consequences

### Positive
- Crisp, predictable HTTP semantics and status codes.
- Runtime safety at the API boundary with a single source of truth for validation and TypeScript types.
- Endpoints are immediately consumable by external clients (mobile apps, automated tests, `curl`).

### Trade-offs
- Slightly more boilerplate than Server Actions (explicit `fetch` calls and response parsing on the client), which is well worth the clarity and portability.
