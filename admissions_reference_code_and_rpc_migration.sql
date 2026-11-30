-- =============================================================================
-- SK TAPE BALL ACADEMY — ADMISSIONS REFERENCE CODE & SAFE SUBMISSION/LOOKUP RPC
-- Status  : FOR REVIEW ONLY — DO NOT EXECUTE WITHOUT APPROVAL
-- Safety  : - Preserves all existing records (no UPDATE/DELETE/backfill).
--           - Preserves existing RLS policies and anon INSERT-only privileges.
--           - Generates unique ADM-YY-NNNNN reference codes server-side on INSERT.
--           - Returns the persisted reference_code only to the submitting caller
--             and requires reference_code + >=7 phone digits for status lookup.
-- =============================================================================

-- 1. Add nullable reference_code column (does not alter existing rows)
ALTER TABLE public.admissions
  ADD COLUMN IF NOT EXISTS reference_code TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS admissions_reference_code_unique_idx
  ON public.admissions (reference_code)
  WHERE reference_code IS NOT NULL;

-- 2. Sequence & BEFORE INSERT trigger for server-side ADM-YY-NNNNN codes
CREATE SEQUENCE IF NOT EXISTS public.admissions_ref_seq
  START 1000 MINVALUE 1000 INCREMENT BY 1 CACHE 1;

CREATE OR REPLACE FUNCTION public.trg_admissions_set_ref_code()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_seq_val TEXT;
BEGIN
  v_seq_val := pg_catalog.nextval('public.admissions_ref_seq'::pg_catalog.regclass)::pg_catalog.text;
  NEW.reference_code :=
    'ADM-'
    || pg_catalog.to_char(COALESCE(NEW.created_at, pg_catalog.now()) AT TIME ZONE 'UTC', 'YY')
    || '-'
    || pg_catalog.lpad(v_seq_val, GREATEST(5, pg_catalog.length(v_seq_val)), '0');
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.trg_admissions_set_ref_code() FROM PUBLIC;

DROP TRIGGER IF EXISTS set_admissions_ref_code ON public.admissions;
CREATE TRIGGER set_admissions_ref_code
  BEFORE INSERT ON public.admissions
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_admissions_set_ref_code();

-- 3. Secure public submission RPC: validates all required fields, forces
--    status = 'pending', inserts into public.admissions, and returns ONLY the
--    persisted identifier & summary of the newly created row (no public SELECT).
CREATE OR REPLACE FUNCTION public.submit_public_admission(p_payload JSONB)
RETURNS TABLE (
  id UUID,
  reference_code TEXT,
  applicant_name TEXT,
  requested_program TEXT,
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
    admissions.applicant_name,
    admissions.requested_program,
    admissions.status,
    admissions.created_at;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_public_admission(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_public_admission(JSONB) TO anon;

-- 4. Secure Track Application RPC: requires BOTH persisted reference_code AND
--    >= 7 matching digits of the applicant/guardian contact number.
CREATE OR REPLACE FUNCTION public.lookup_application_status(
  p_reference_code TEXT,
  p_contact_digits TEXT
)
RETURNS TABLE (
  reference_code TEXT,
  applicant_name TEXT,
  requested_program TEXT,
  status TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_clean_ref    TEXT := pg_catalog.upper(pg_catalog.btrim(COALESCE(p_reference_code, '')));
  v_clean_digits TEXT := pg_catalog.regexp_replace(COALESCE(p_contact_digits, ''), '\D', '', 'g');
  v_last7        TEXT;
BEGIN
  IF v_clean_ref = '' OR pg_catalog.length(v_clean_digits) < 7 THEN
    RETURN;
  END IF;

  v_last7 := pg_catalog.right(v_clean_digits, 7);

  RETURN QUERY
  SELECT
    a.reference_code,
    a.applicant_name,
    a.requested_program,
    a.status,
    a.created_at
  FROM public.admissions a
  WHERE a.reference_code IS NOT NULL
    AND pg_catalog.upper(a.reference_code) = v_clean_ref
    AND (
      (
        pg_catalog.length(pg_catalog.regexp_replace(COALESCE(a.whatsapp_number, ''), '\D', '', 'g')) >= 7
        AND pg_catalog.right(pg_catalog.regexp_replace(COALESCE(a.whatsapp_number, ''), '\D', '', 'g'), 7) = v_last7
      )
      OR (
        pg_catalog.length(pg_catalog.regexp_replace(COALESCE(a.guardian_phone, ''), '\D', '', 'g')) >= 7
        AND pg_catalog.right(pg_catalog.regexp_replace(COALESCE(a.guardian_phone, ''), '\D', '', 'g'), 7) = v_last7
      )
      OR (
        pg_catalog.length(pg_catalog.regexp_replace(COALESCE(a.phone, ''), '\D', '', 'g')) >= 7
        AND pg_catalog.right(pg_catalog.regexp_replace(COALESCE(a.phone, ''), '\D', '', 'g'), 7) = v_last7
      )
      OR (
        pg_catalog.length(pg_catalog.regexp_replace(COALESCE(a.student_phone, ''), '\D', '', 'g')) >= 7
        AND pg_catalog.right(pg_catalog.regexp_replace(COALESCE(a.student_phone, ''), '\D', '', 'g'), 7) = v_last7
      )
    )
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.lookup_application_status(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_application_status(TEXT, TEXT) TO anon, authenticated;
