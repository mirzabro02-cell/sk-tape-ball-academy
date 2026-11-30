-- =============================================================================
-- SK TAPE BALL ACADEMY — REVISED ADMISSIONS IDENTIFIER & SECURE RPC MIGRATION
-- Status  : FOR REVIEW ONLY — DO NOT EXECUTE WITHOUT APPROVAL
-- Safety  : - Preserves all existing records (no UPDATE/DELETE/backfill).
--           - Does NOT create, drop, or replace any triggers.
--           - Preserves existing RLS policies and anon INSERT-only table grants.
--           - Uses unguessable 122-bit UUID-based reference_code (non-sequential).
--           - Public tracking reveals NO applicant name or personal details and
--             requires both the unguessable identifier and matching phone digits.
-- =============================================================================

-- 0. Optional read-only preflight checks (run separately if not already checked):
--    SELECT column_name, is_nullable, column_default
--    FROM information_schema.columns
--    WHERE table_schema = 'public' AND table_name = 'admissions' AND column_name = 'program_id';
--
--    SELECT tgname, pg_catalog.pg_get_triggerdef(oid, true)
--    FROM pg_catalog.pg_trigger
--    WHERE tgrelid = 'public.admissions'::pg_catalog.regclass AND NOT tgisinternal;

-- 1. Add nullable reference_code column (no DEFAULT so existing rows stay NULL)
ALTER TABLE public.admissions
  ADD COLUMN IF NOT EXISTS reference_code TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS admissions_reference_code_unique_idx
  ON public.admissions (reference_code)
  WHERE reference_code IS NOT NULL;

-- 2. Secure public submission RPC:
--    - Validates required form fields and date_of_birth-based minor consent.
--    - Generates an unguessable 122-bit UUID-based reference_code (ADM-<UUID>)
--      tied directly to the newly inserted row without modifying any triggers.
--    - Omits program_id so PostgreSQL uses NULL or any column DEFAULT.
--    - Returns ONLY non-sensitive confirmation fields (id, reference_code, status, created_at).
--    - Granted to anon and authenticated because /register is reachable both
--      when signed out and while signed in in the same browser.
CREATE OR REPLACE FUNCTION public.submit_public_admission(p_payload JSONB)
RETURNS TABLE (
  id UUID,
  reference_code TEXT,
  status TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_applicant_name      TEXT := pg_catalog.btrim(COALESCE(p_payload->>'applicant_name', ''));
  v_dob_raw             TEXT := pg_catalog.btrim(COALESCE(p_payload->>'date_of_birth', ''));
  v_dob                 DATE;
  v_is_minor            BOOLEAN;
  v_age                 INTEGER;
  v_gender              TEXT := NULLIF(pg_catalog.btrim(COALESCE(p_payload->>'gender', '')), '');
  v_city_area           TEXT := pg_catalog.btrim(COALESCE(p_payload->>'city_area', ''));
  v_student_phone       TEXT := NULLIF(pg_catalog.btrim(COALESCE(p_payload->>'student_phone', '')), '');
  v_student_email       TEXT := NULLIF(pg_catalog.btrim(COALESCE(p_payload->>'student_email', '')), '');
  v_guardian_name       TEXT := pg_catalog.btrim(COALESCE(p_payload->>'guardian_name', ''));
  v_relationship        TEXT := pg_catalog.btrim(COALESCE(p_payload->>'relationship', ''));
  v_guardian_phone      TEXT := pg_catalog.btrim(COALESCE(p_payload->>'guardian_phone', ''));
  v_whatsapp_number     TEXT := pg_catalog.btrim(COALESCE(p_payload->>'whatsapp_number', ''));
  v_guardian_email      TEXT := NULLIF(pg_catalog.btrim(COALESCE(p_payload->>'guardian_email', '')), '');
  v_requested_program   TEXT := pg_catalog.btrim(COALESCE(p_payload->>'requested_program', ''));
  v_experience_level    TEXT := pg_catalog.btrim(COALESCE(p_payload->>'experience_level', ''));
  v_preferred_batch     TEXT := pg_catalog.btrim(COALESCE(p_payload->>'preferred_batch', ''));
  v_additional_message  TEXT := NULLIF(pg_catalog.btrim(COALESCE(p_payload->>'additional_message', '')), '');
  v_guardian_consent    BOOLEAN := COALESCE((p_payload->>'guardian_consent')::BOOLEAN, FALSE);
  v_privacy_consent     BOOLEAN := COALESCE((p_payload->>'privacy_consent')::BOOLEAN, FALSE);
  v_photography_consent BOOLEAN := COALESCE((p_payload->>'photography_consent')::BOOLEAN, FALSE);
  v_reference_code      TEXT := 'ADM-' || pg_catalog.upper(pg_catalog.gen_random_uuid()::pg_catalog.text);
BEGIN
  IF v_dob_raw = '' THEN
    RAISE EXCEPTION 'Date of birth is required.' USING ERRCODE = '23514';
  END IF;

  v_dob := v_dob_raw::DATE;
  IF v_dob > CURRENT_DATE THEN
    RAISE EXCEPTION 'Date of birth cannot be in the future.' USING ERRCODE = '23514';
  END IF;

  v_is_minor := v_dob > (CURRENT_DATE - INTERVAL '18 years')::date;
  v_age := pg_catalog.date_part('year', pg_catalog.age(CURRENT_DATE, v_dob))::INTEGER;

  IF pg_catalog.char_length(v_applicant_name) < 2
     OR (v_is_minor AND NOT v_guardian_consent)
     OR pg_catalog.char_length(v_city_area) < 1
     OR pg_catalog.char_length(v_guardian_name) < 2
     OR pg_catalog.char_length(v_relationship) < 1
     OR pg_catalog.char_length(v_guardian_phone) < 7
     OR pg_catalog.char_length(v_whatsapp_number) < 7
     OR pg_catalog.char_length(v_requested_program) < 1
     OR pg_catalog.char_length(v_experience_level) < 1
     OR pg_catalog.char_length(v_preferred_batch) < 1
     OR NOT v_privacy_consent
  THEN
    RAISE EXCEPTION 'Application validation failed. Required fields or consents are missing.'
      USING ERRCODE = '23514';
  END IF;

  RETURN QUERY
  INSERT INTO public.admissions (
    reference_code,
    applicant_name,
    date_of_birth,
    age,
    is_minor,
    gender,
    city_area,
    phone,
    email,
    student_phone,
    student_email,
    guardian_name,
    relationship,
    guardian_phone,
    whatsapp_number,
    guardian_email,
    requested_program,
    experience_level,
    preferred_batch,
    additional_message,
    guardian_consent,
    privacy_consent,
    photography_consent,
    status
  )
  VALUES (
    v_reference_code,
    v_applicant_name,
    v_dob,
    v_age,
    v_is_minor,
    v_gender,
    v_city_area,
    COALESCE(v_student_phone, v_guardian_phone),
    COALESCE(v_student_email, v_guardian_email),
    v_student_phone,
    v_student_email,
    v_guardian_name,
    v_relationship,
    v_guardian_phone,
    v_whatsapp_number,
    v_guardian_email,
    v_requested_program,
    v_experience_level,
    v_preferred_batch,
    v_additional_message,
    v_guardian_consent,
    v_privacy_consent,
    v_photography_consent,
    'pending'
  )
  RETURNING
    admissions.id,
    admissions.reference_code,
    admissions.status,
    admissions.created_at;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_public_admission(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_public_admission(JSONB) TO anon, authenticated;

-- 3. Secure Track Application RPC:
--    - Prevents enumeration via 122-bit unguessable identifier + phone verification.
--    - Also locates already-submitted legacy rows (where reference_code IS NULL)
--      via their persisted unguessable row UUID (admissions.id), without altering
--      existing rows.
--    - Reveals NO applicant name, guardian details, program, or other PII:
--      returns ONLY (reference_code, status, created_at).
CREATE OR REPLACE FUNCTION public.lookup_application_status(
  p_reference_code TEXT,
  p_contact_digits TEXT
)
RETURNS TABLE (
  reference_code TEXT,
  status TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_clean_ref    TEXT := pg_catalog.btrim(COALESCE(p_reference_code, ''));
  v_clean_digits TEXT := pg_catalog.regexp_replace(COALESCE(p_contact_digits, ''), '\D', '', 'g');
  v_ref_upper    TEXT;
  v_ref_lower    TEXT;
  v_match_digits TEXT;
  v_use_last10   BOOLEAN;
BEGIN
  IF v_clean_ref = '' OR pg_catalog.length(v_clean_digits) < 7 THEN
    RETURN;
  END IF;

  v_ref_upper := pg_catalog.upper(v_clean_ref);
  v_ref_lower := pg_catalog.lower(v_clean_ref);
  v_use_last10 := pg_catalog.length(v_clean_digits) >= 10;
  v_match_digits := CASE
    WHEN v_use_last10 THEN pg_catalog.right(v_clean_digits, 10)
    ELSE v_clean_digits
  END;

  RETURN QUERY
  SELECT
    COALESCE(a.reference_code, a.id::pg_catalog.text) AS reference_code,
    a.status,
    a.created_at
  FROM public.admissions a
  WHERE (
      (a.reference_code IS NOT NULL AND pg_catalog.upper(a.reference_code) = v_ref_upper)
      OR (a.reference_code IS NULL AND a.id::pg_catalog.text = v_ref_lower)
    )
    AND EXISTS (
      SELECT 1
      FROM pg_catalog.unnest(ARRAY[
        pg_catalog.regexp_replace(COALESCE(a.whatsapp_number, ''), '\D', '', 'g'),
        pg_catalog.regexp_replace(COALESCE(a.guardian_phone, ''), '\D', '', 'g'),
        pg_catalog.regexp_replace(COALESCE(a.phone, ''), '\D', '', 'g'),
        pg_catalog.regexp_replace(COALESCE(a.student_phone, ''), '\D', '', 'g')
      ]) AS d(digits)
      WHERE (
        v_use_last10
        AND pg_catalog.length(d.digits) >= 10
        AND pg_catalog.right(d.digits, 10) = v_match_digits
      )
      OR (
        NOT v_use_last10
        AND pg_catalog.length(d.digits) BETWEEN 7 AND 9
        AND d.digits = v_match_digits
      )
    )
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.lookup_application_status(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_application_status(TEXT, TEXT) TO anon, authenticated;
