-- =============================================================================
-- SK TAPE BALL ACADEMY — REVISED ADMISSIONS RLS & GRANTS MIGRATION (UNEXECUTED)
-- =============================================================================
-- Purpose : 1. Keep RLS enabled on public.admissions.
--           2. Allow anon to INSERT valid pending applications only.
--           3. Block anon SELECT, UPDATE, DELETE, and TRUNCATE.
--           4. Allow admin-only SELECT and UPDATE via public.profiles
--              (verified columns: id UUID, role TEXT = 'admin'), without using
--              the missing public.is_academy_admin() helper.
-- Safety  : Preserves all existing records; no unrelated tables, functions,
--           or storage changes.
-- Status  : For review only — DO NOT execute until approved.
-- =============================================================================

ALTER TABLE public.admissions ENABLE ROW LEVEL SECURITY;

-- Table-level privileges: anon gets INSERT only; authenticated gets SELECT/UPDATE only
REVOKE SELECT, UPDATE, DELETE, TRUNCATE ON TABLE public.admissions FROM anon;
GRANT INSERT ON TABLE public.admissions TO anon;

REVOKE DELETE, TRUNCATE ON TABLE public.admissions FROM authenticated;
GRANT SELECT, UPDATE ON TABLE public.admissions TO authenticated;

-- Remove prior candidate policy name if re-applied cleanly
DROP POLICY IF EXISTS admissions_public_insert ON public.admissions;
DROP POLICY IF EXISTS admissions_admin_select ON public.admissions;
DROP POLICY IF EXISTS admissions_admin_update ON public.admissions;

-- 1. Public anonymous registration: INSERT valid pending applications only
CREATE POLICY admissions_public_insert
  ON public.admissions
  FOR INSERT
  TO anon
  WITH CHECK (
    status = 'pending'
    AND char_length(btrim(COALESCE(applicant_name, ''))) >= 2
    AND date_of_birth IS NOT NULL
    AND date_of_birth <= CURRENT_DATE
    AND (
      date_of_birth <= (CURRENT_DATE - INTERVAL '18 years')::date
      OR guardian_consent IS TRUE
    )
    AND char_length(btrim(COALESCE(city_area, ''))) >= 1
    AND char_length(btrim(COALESCE(guardian_name, ''))) >= 2
    AND char_length(btrim(COALESCE(relationship, ''))) >= 1
    AND char_length(btrim(COALESCE(guardian_phone, ''))) >= 7
    AND char_length(btrim(COALESCE(whatsapp_number, ''))) >= 7
    AND char_length(btrim(COALESCE(requested_program, ''))) >= 1
    AND char_length(btrim(COALESCE(experience_level, ''))) >= 1
    AND char_length(btrim(COALESCE(preferred_batch, ''))) >= 1
    AND privacy_consent IS TRUE
  );

-- 2. Admin-only read access (verified against public.profiles.id + role = 'admin')
CREATE POLICY admissions_admin_select
  ON public.admissions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role = 'admin'
    )
  );

-- 3. Admin-only update access (verified against public.profiles.id + role = 'admin')
CREATE POLICY admissions_admin_update
  ON public.admissions
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role = 'admin'
    )
  );
