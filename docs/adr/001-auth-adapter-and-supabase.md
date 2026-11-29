# ADR 001: Swappable Auth Verifier Adapter over Supabase Auth

- **Status:** Accepted
- **Date:** 2026-11-30

## Context

The application requires authentication (sign up, login, logout) using `@supabase/supabase-js` and `@supabase/ssr`. At the same time, real-world EdTech platforms often evolve their identity architecture over time:
- Early-stage platforms typically use a single unified IdP for both students and internal staff.
- As the platform scales, organizations frequently split **CIAM** (student/parent accounts) from **Workforce IAM** (Google Workspace / Microsoft Entra ID SSO for staff and admins) or offload JWT validation to an **API Gateway**.

Tightly coupling API routes and authorization policies directly to Supabase's raw `User` object makes that evolution costly.

## Decision

1. **Use Supabase Auth (`@supabase/ssr`) as the active IdP** for email/password sign-up, login, logout, and HTTP-only cookie JWT session management.
2. **Isolate identity verification behind an `AuthVerifier` interface** (`lib/server/auth/types.ts`) that resolves a provider-agnostic `Actor { id, email, role }`.
3. **Implement `SupabaseAuthVerifier`** (`lib/server/auth/supabase-verifier.ts`) using `supabase.auth.getUser()` rather than `getSession()`.
   - `getSession()` only reads the cookie without validating token signature/revocation with the Auth server.
   - `getUser()` validates the JWT server-side on every request.
4. **Centralize the active verifier in `lib/server/auth/index.ts`** (`getAuthContext()` / `requireAuth()`).

## Consequences

### Positive
- Route handlers and RBAC policies only depend on `Actor`, never on raw Supabase Auth internals.
- Migrating to an API Gateway (reading verified identity headers) or composing dual IdPs (e.g., Supabase for students + Entra ID / Google Workspace for admins) only requires swapping or composing the verifier in `lib/server/auth/index.ts`.
- Server-side JWT validation prevents forged or revoked session cookies.

### Trade-offs
- `getUser()` performs a round-trip to the Supabase Auth service per authenticated server request. In high-throughput production deployments, this can be optimized with local JWKS verification (`getClaims()`) inside the same `AuthVerifier` adapter without changing callers.
