# Contour Mini-LMS

A full-stack lite Learning Management System for booking and managing student consultations, built with **Next.js 16 (App Router)**, **TypeScript**, **Supabase (`@supabase/supabase-js`, `@supabase/ssr`, PostgreSQL)**, **Zod v4**, and **shadcn/ui**.

---

## Features

- **Authentication:** Sign up, login, and logout backed by Supabase Auth (`@supabase/ssr` HTTP-only JWT cookies), wrapped behind a provider-agnostic `AuthVerifier` interface.
- **Role-Based Access Control (RBAC):** Defense-in-depth combining a strict-TypeScript, Pundit-inspired `Policy`/`Action` engine with PostgreSQL Row Level Security (RLS).
- **Student Dashboard (`/dashboard`):**
  - Book new consultations (`First Name`, `Last Name`, `Reason`, `Datetime`).
  - View and filter personal consultations (`All` | `Scheduled` | `Completed` | `Cancelled`).
  - Mark consultations as **Complete / Incomplete**.
  - **Reschedule** upcoming (`scheduled`) consultations.
  - **Cancel** consultations (soft-cancel preserving audit history).
- **Admin View (`/admin`):**
  - Read-only system-wide overview of all consultations across all students.
  - Live search (by student name, account email, or reason) and status filtering.

---

## Local Setup Instructions

### Prerequisites
- [Docker](https://www.docker.com/) (Docker Desktop, OrbStack, or Colima) running locally
- [Bun](https://bun.sh/) v1.1+ (or Node.js 20+ if using `npm`/`npx`)

### 1. Install dependencies
```bash
bun install
```

### 2. Start local Supabase & apply migrations + seed data
```bash
bunx supabase start
bunx supabase db reset
```
`bunx supabase start` prints your local **Project URL** and **Publishable Key** (you can also view them anytime via `bunx supabase status`).

### 3. Configure environment variables
Create `.env.local` in the project root using the values from `bunx supabase status`:
```env
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-local-publishable-key>
```

### 4. Run the development server
```bash
bun dev
```
Open [http://localhost:3000](http://localhost:3000).

> **Local Supabase Dev Tools:**
> - **Supabase Studio:** `http://127.0.0.1:54323`
> - **Mailpit (local emails):** `http://127.0.0.1:54324`

---

## Seeded Test Accounts

Running `bunx supabase db reset` executes `supabase/seed.sql`, provisioning the following accounts and 5 sample consultations across two students:

| Role | Email | Password | Seeded Data |
| --- | --- | --- | --- |
| **Admin** | `admin@contour.edu.au` | `AdminPass123!` | Sees all 5 consultations across both students |
| **Student** | `student@contour.edu.au` | `StudentPass123!` | 3 consultations (scheduled, completed, cancelled) |
| **Student** | `alex.chen@contour.edu.au` | `StudentPass123!` | 2 consultations (scheduled, completed) |

New users who sign up through `/auth/sign-up` are automatically provisioned as `student` via the `on_auth_user_created` PostgreSQL trigger.

---

## Verification Commands

```bash
bun run lint        # Run oxlint across the codebase
bun test            # Run ConsultationPolicy unit tests
bunx tsc --noEmit   # Strict TypeScript type-check
bun run test:e2e    # Run Playwright E2E suite (Auth, Student CRUD, RBAC, Admin)
bun run build       # Production Next.js build
```

---

## Architecture Overview

```text
app/
├── api/
│   ├── me/route.ts                     # GET current Actor (id, email, role)
│   ├── consultations/
│   │   ├── route.ts                    # GET (own) & POST (create)
│   │   └── [id]/route.ts               # PATCH (toggle_complete | reschedule | cancel)
│   └── admin/
│       └── consultations/route.ts      # GET all consultations (Admin-only)
├── auth/                               # Login, sign-up, password reset flows
├── dashboard/page.tsx                  # Student dashboard (Server guard + Client UI)
├── admin/page.tsx                      # Admin read-only view (Policy guard + Client UI)
└── page.tsx                            # Role-aware landing / redirect
lib/
├── database.types.ts                   # Auto-generated from Postgres via Supabase CLI
├── supabase/
│   ├── client.ts                       # Browser client
│   ├── server.ts                       # Typed Server client (<Database>)
│   └── proxy.ts                        # Session refresh + HTML redirect (exempts /api/*)
└── server/
    ├── auth/                           # Swappable AuthVerifier + SupabaseAuthVerifier
    ├── policies/                       # Strict-TS Policy/Action engine + ConsultationPolicy + tests
    ├── schemas/                        # Zod v4 runtime validation schemas
    └── http.ts                         # Centralized error -> HTTP status mapping
supabase/
├── config.jsonc                        # Local Supabase stack configuration
├── migrations/                         # Forward-only SQL migrations (schema, triggers, RLS)
└── seed.sql                            # Deterministic local development fixtures
docs/adr/                               # Architectural Decision Records (001–004)
```

---

## REST API Reference

All endpoints require an authenticated session cookie (otherwise returning `401 Unauthorized` JSON).

| Method | Endpoint | Allowed Role | Description | Key Status Codes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/me` | Student, Admin | Returns normalized `{ actor: { id, email, role } }` | `200`, `401` |
| `GET` | `/api/consultations` | Student | Lists authenticated student's own consultations | `200`, `401` |
| `POST` | `/api/consultations` | Student | Books a consultation (`firstName`, `lastName`, `reason`, `scheduledAt`) | `201`, `400`, `401`, `403` |
| `PATCH` | `/api/consultations/[id]` | Student (owner) | `{ action: "toggle_complete" \| "reschedule" \| "cancel", scheduledAt? }` | `200`, `400`, `401`, `403`, `404`, `409` |
| `GET` | `/api/admin/consultations` | Admin | Lists all consultations across all students with account email | `200`, `401`, `403` |

---

## Architectural Decision Records (ADRs)

Detailed rationales and trade-offs are documented in `docs/adr/`:

- **[ADR 001 — Swappable Auth Verifier over Supabase Auth](./docs/adr/001-auth-adapter-and-supabase.md):** Isolates `supabase.auth.getUser()` behind an `AuthVerifier` interface so Student CIAM and Staff Workforce SSO (or an API Gateway) can be swapped/composed without changing routes or policies.
- **[ADR 002 — Defense-in-Depth RBAC (Policy Engine + RLS)](./docs/adr/002-rbac-policy-engine-and-rls.md):** Combines a Pundit-style TypeScript `Policy`/`Action` layer (`403 PermissionDenied` vs `409 InvariantFailed`) with PostgreSQL RLS (`is_admin()` `SECURITY DEFINER`, no self-escalation, no hard deletes).
- **[ADR 003 — REST API Routes & Zod Validation over Server Actions](./docs/adr/003-api-routes-over-server-actions.md):** Uses explicit Route Handlers, runtime Zod v4 schemas, centralized HTTP error mapping, and `/api/*` proxy exemption.
- **[ADR 004 — Consultation Lifecycle, Schema & Seed Strategy](./docs/adr/004-consultation-lifecycle-and-schema.md):** Covers `profiles.email` mirroring for PostgREST joins, soft-cancel with DB check constraint, composite indexing, and deterministic seed UUIDs.

---

## Key Assumptions & Justifications

- **Soft-cancel over hard delete:** Cancelling sets `status = 'cancelled'` and `cancelled_at = now()` so administrators retain full audit visibility and students can see their cancellation history.
- **State transition invariants:**
  - Only `scheduled` consultations can be rescheduled (and only to a future datetime).
  - `cancelled` consultations cannot be toggled between complete/incomplete or re-cancelled.
  - `scheduled` and `completed` consultations can be toggled back and forth.
- **Role separation:** Admins are strictly read-only (`ConsultationPolicy` denies `create`/`toggleComplete`/`reschedule`/`cancel` for admins) and are routed to `/admin`, while students are routed to `/dashboard`.
- **No self-escalation:** Every new signup receives `role = 'student'` via database trigger, and `public.profiles` exposes no client-writable `UPDATE` RLS policy.

---

## What I Would Improve With More Time

1. **Direct DB/RLS integration tests:** Add automated tests querying PostgREST directly against local Supabase to assert RLS boundaries independently of our policy unit tests and Playwright E2E suite.
2. **Email sync trigger:** Add an `AFTER UPDATE OF email ON auth.users` trigger so `public.profiles.email` stays synchronized if email-change flows are enabled.
3. **Pagination & server-side filtering:** Add cursor-based pagination and server-side search/status filtering on `GET /api/admin/consultations` to scale cleanly to tens of thousands of bookings.
4. **Dual-IdP / Workforce SSO:** Compose `AuthVerifier` so internal staff/admins authenticate via Google Workspace / Microsoft Entra ID while students continue using CIAM.
5. **Rate limiting & observability:** Add edge rate limiting on booking/auth endpoints and structured request logging with correlation IDs.
