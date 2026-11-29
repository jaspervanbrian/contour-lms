-- =============================================================================
-- Contour Mini-LMS: Local Development Seed Data
-- =============================================================================
-- Seeded accounts (local development & reviewer testing):
--   Admin:     admin@contour.edu.au      / AdminPass123!
--   Student 1: student@contour.edu.au    / StudentPass123!
--   Student 2: alex.chen@contour.edu.au  / StudentPass123!
-- =============================================================================

do $$
declare
  v_admin_id uuid := '11111111-1111-4111-8111-111111111111';
  v_student1_id uuid := '22222222-2222-4222-8222-222222222222';
  v_student2_id uuid := '33333333-3333-4333-8333-333333333333';
begin
  -- 1. Seed auth.users (triggers public.handle_new_user -> creates 'student' profiles)
  insert into auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token,
    is_sso_user,
    is_anonymous
  )
  values
    (
      '00000000-0000-0000-0000-000000000000',
      v_admin_id,
      'authenticated',
      'authenticated',
      'admin@contour.edu.au',
      extensions.crypt('AdminPass123!', extensions.gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      '',
      false,
      false
    ),
    (
      '00000000-0000-0000-0000-000000000000',
      v_student1_id,
      'authenticated',
      'authenticated',
      'student@contour.edu.au',
      extensions.crypt('StudentPass123!', extensions.gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      '',
      false,
      false
    ),
    (
      '00000000-0000-0000-0000-000000000000',
      v_student2_id,
      'authenticated',
      'authenticated',
      'alex.chen@contour.edu.au',
      extensions.crypt('StudentPass123!', extensions.gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      '',
      false,
      false
    )
  on conflict (id) do nothing;

  -- 2. Seed matching auth.identities for email/password login
  insert into auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  )
  values
    (
      v_admin_id,
      v_admin_id,
      jsonb_build_object('sub', v_admin_id::text, 'email', 'admin@contour.edu.au', 'email_verified', true, 'phone_verified', false),
      'email',
      v_admin_id::text,
      now(),
      now(),
      now()
    ),
    (
      v_student1_id,
      v_student1_id,
      jsonb_build_object('sub', v_student1_id::text, 'email', 'student@contour.edu.au', 'email_verified', true, 'phone_verified', false),
      'email',
      v_student1_id::text,
      now(),
      now(),
      now()
    ),
    (
      v_student2_id,
      v_student2_id,
      jsonb_build_object('sub', v_student2_id::text, 'email', 'alex.chen@contour.edu.au', 'email_verified', true, 'phone_verified', false),
      'email',
      v_student2_id::text,
      now(),
      now(),
      now()
    )
  on conflict (provider_id, provider) do nothing;

  -- 3. Promote the admin account
  update public.profiles
  set role = 'admin'
  where id = v_admin_id;

  -- 4. Seed sample consultations across both students
  insert into public.consultations (
    student_id,
    first_name,
    last_name,
    reason,
    scheduled_at,
    status,
    cancelled_at
  )
  values
    (
      v_student1_id,
      'Maya',
      'Patel',
      'VCE Mathematical Methods — Integration by substitution exam prep',
      now() + interval '2 days',
      'scheduled',
      null
    ),
    (
      v_student1_id,
      'Maya',
      'Patel',
      'Chemistry Unit 3 — Equilibrium & Le Chatelier review',
      now() - interval '3 days',
      'completed',
      null
    ),
    (
      v_student1_id,
      'Maya',
      'Patel',
      'English Language — Analytical commentary draft feedback',
      now() + interval '5 days',
      'cancelled',
      now() - interval '1 day'
    ),
    (
      v_student2_id,
      'Alex',
      'Chen',
      'Specialist Mathematics — Complex numbers & Argand diagrams',
      now() + interval '1 day',
      'scheduled',
      null
    ),
    (
      v_student2_id,
      'Alex',
      'Chen',
      'Physics Unit 4 — Wave-particle duality practice SAC',
      now() - interval '5 days',
      'completed',
      null
    );
end;
$$;
