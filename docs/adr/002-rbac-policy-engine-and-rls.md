# ADR 002: Defense-in-Depth RBAC (TypeScript Policy Engine + Postgres RLS)

- **Status:** Accepted
- **Date:** 2026-11-30

## Context

The system defines two distinct roles:
- **Student:** Can create consultations and view, complete/incomplete, reschedule, and cancel only their own consultations.
- **Admin:** Has read-only visibility across all consultations in the entire system.

In Supabase, the public publishable/`anon` key is intentionally exposed to the browser and PostgREST exposes the `public` schema. Leaving RLS disabled on `public` tables allows anyone with the public key to bypass Next.js API routes and query/mutate arbitrary rows directly. Conversely, putting *all* business and role rules exclusively in SQL RLS policies makes complex state transitions harder to read, test, and map to precise HTTP status codes.

## Decision

Adopt a **Defense-in-Depth** authorization architecture:

1. **Application Layer (Primary — `lib/server/policies/`):**
   - Implement a strict TypeScript, Pundit-inspired `Policy` / `Action` engine (`policy.ts`) and a domain-specific `ConsultationPolicy` (`consultation.policy.ts`).
   - Explicitly separate **authorization** (`allow(...)` → `PermissionDenied` → HTTP `403 Forbidden`) from **domain state invariants** (`require(...)` → `InvariantFailed` → HTTP `409 Conflict`).
   - Support both boolean checks (`policy.check("listAll")` for page guards) and throwing assertions (`policy.assert("reschedule")` for API routes).
   - Cover all role, ownership, and status transitions with fast unit tests (`bun test`).

2. **Database Layer (Safety Net — PostgreSQL RLS):**
   - Enable RLS on `public.profiles` and `public.consultations`, and always query Postgres using the user-scoped `supabase-ssr` client (never a god-mode `service_role` key in user request paths).
   - Use a `SECURITY DEFINER` helper function `public.is_admin()` with `SET search_path = ''` to check admin status without triggering recursive RLS evaluation on `public.profiles`.
   - Provide **no `UPDATE`/`INSERT`/`DELETE` RLS policies** on `public.profiles` for `authenticated` users, preventing self-escalation to `admin`.
   - Provide **no `DELETE` RLS policy** on `public.consultations`, reinforcing soft-cancel auditability.

## Consequences

### Positive
- Authorization and business invariants are expressive, strictly typed, and unit-testable in milliseconds without spinning up Postgres.
- Even if an API route accidentally omitted a `WHERE student_id = actor.id` filter—or if a client hit PostgREST directly—PostgreSQL RLS blocks unauthorized access.
- Scales naturally to additional LMS entities (`CoursePolicy`, `EnrollmentPolicy`) and ABAC rules.

### Trade-offs
- Basic row-ownership and admin-read rules exist in both TypeScript and SQL. This small duplication is intentional for defense-in-depth and is kept minimal by leaving state-transition invariants strictly in TypeScript + DB constraints.
