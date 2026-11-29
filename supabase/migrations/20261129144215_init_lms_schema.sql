-- =============================================================================
-- Contour Mini-LMS: Initial Schema, Triggers, and Defense-in-Depth RLS
-- =============================================================================

-- 1. Enums
create type public.user_role as enum ('student', 'admin');
create type public.consultation_status as enum ('scheduled', 'completed', 'cancelled');

-- 2. Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 3. Profiles table (1-to-1 with auth.users)
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  role public.user_role not null default 'student',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- Automatically provision a 'student' profile when a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, role)
  values (new.id, coalesce(new.email, ''), 'student')
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- SECURITY DEFINER helper to check admin role without causing RLS recursion.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 4. Consultations table
create table public.consultations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  first_name text not null check (char_length(trim(first_name)) > 0),
  last_name text not null check (char_length(trim(last_name)) > 0),
  reason text not null check (char_length(trim(reason)) > 0),
  scheduled_at timestamptz not null,
  status public.consultation_status not null default 'scheduled',
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint consultations_cancelled_at_consistency check (
    (status = 'cancelled' and cancelled_at is not null) or
    (status <> 'cancelled' and cancelled_at is null)
  )
);

create index consultations_student_scheduled_idx
  on public.consultations (student_id, scheduled_at desc);

create index consultations_scheduled_idx
  on public.consultations (scheduled_at desc);

create trigger consultations_set_updated_at
  before update on public.consultations
  for each row
  execute function public.set_updated_at();

-- 5. Row Level Security (Defense-in-Depth alongside TypeScript Policies)
alter table public.profiles enable row level security;
alter table public.consultations enable row level security;

-- Profiles: users read their own; admins read all.
-- No INSERT/UPDATE/DELETE policies for `authenticated` -> prevents role self-escalation.
create policy "users_read_own_profile"
  on public.profiles
  for select
  to authenticated
  using (id = auth.uid());

create policy "admins_read_all_profiles"
  on public.profiles
  for select
  to authenticated
  using (public.is_admin());

-- Consultations: students manage only their own rows; admins have read-only access to all.
-- No DELETE policy -> soft-cancel preserves audit history.
create policy "students_select_own_consultations"
  on public.consultations
  for select
  to authenticated
  using (student_id = auth.uid());

create policy "students_insert_own_consultations"
  on public.consultations
  for insert
  to authenticated
  with check (student_id = auth.uid());

create policy "students_update_own_consultations"
  on public.consultations
  for update
  to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid());

create policy "admins_select_all_consultations"
  on public.consultations
  for select
  to authenticated
  using (public.is_admin());
