# ADR 004: Consultation Lifecycle, Schema Design & Seed Strategy

- **Status:** Accepted
- **Date:** 2026-11-30

## Context

We need a PostgreSQL schema that supports student consultation booking, completion toggling, rescheduling, cancellation, and system-wide admin visibility, along with version-controlled migrations and reproducible local test data.

## Decision

1. **Explicit `public.profiles` table (1-to-1 with `auth.users`):**
   - Auto-provisioned as `role = 'student'` via an `AFTER INSERT ON auth.users` trigger (`public.handle_new_user()`).
   - Mirrors `email` from `auth.users` because Supabase PostgREST does not expose the `auth` schema for joins (needed for the Admin view to display student account emails alongside consultations).
2. **Soft-cancel consultation lifecycle (`public.consultation_status`):**
   - Status enum: `'scheduled' | 'completed' | 'cancelled'`.
   - Cancelling sets `status = 'cancelled'` and `cancelled_at = now()` instead of hard-deleting the row, preserving audit history for both students and admins.
   - Enforced at the database level via a `CHECK` constraint (`consultations_cancelled_at_consistency`) ensuring `status = 'cancelled'` if and only if `cancelled_at IS NOT NULL`.
3. **Targeted indexing:**
   - Composite index `(student_id, scheduled_at DESC)` for student dashboard queries.
   - Index `(scheduled_at DESC)` for system-wide admin queries.
4. **Deterministic local seeds (`supabase/seed.sql`):**
   - Uses fixed, RFC-4122-valid UUIDv4 fixtures for 1 seeded Admin and 2 seeded Students with sample consultations across all statuses so `bunx supabase db reset` is idempotent and reviewers can immediately test both roles.

## Consequences

### Positive
- Data integrity is enforced in PostgreSQL (non-empty trimmed text checks, `cancelled_at` consistency, foreign key cascades) in addition to application-level Zod validation.
- Strict TypeScript types are auto-generated directly from Postgres via `supabase gen types typescript > lib/database.types.ts`.

### Trade-offs & Future Improvements
- **Email sync:** Mirroring `email` in `public.profiles` means that if email-change flows are enabled in production, an `AFTER UPDATE OF email ON auth.users` trigger should be added to keep `public.profiles.email` synchronized.
- **Role management:** Admin promotion is currently done via SQL/seed rather than a UI. Adding an admin user-management feature later would pair with a new `ProfilePolicy` following the same pattern as `ConsultationPolicy`.
