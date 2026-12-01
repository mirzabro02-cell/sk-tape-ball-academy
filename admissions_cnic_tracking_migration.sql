-- =============================================================================
-- SK TAPE BALL ACADEMY — ADMISSIONS CNIC & PRIVATE 4-CHAR TRACKING MIGRATION
-- (UNEXECUTED — FOR REVIEW ONLY)
-- =============================================================================
-- Purpose : 1. Store only a masked CNIC (e.g. 35202-*******-1) plus SHA-256
--              cnic_hash and bcrypt tracking_code_hash (never plaintext CNIC
--              or plaintext tracking code at rest).
--           2. Preserve existing internal reference_code (ADM-...) and all
--              existing admission records and RLS policies.
--           3. Generate a private 4-character tracking code ([A-Z][0-9][A-Z][0-9])
--              using CSPRNG (gen_random_bytes with rejection sampling).
--           4. Enforce durable database-backed rate limiting / lockouts on
--              failed lookup attempts in public.admission_lookup_attempts.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Columns on public.admissions (nullable so existing rows remain untouched)
ALTER TABLE public.admissions
  ADD COLUMN IF NOT EXISTS reference_code TEXT,
  ADD COLUMN IF NOT EXISTS cnic_masked TEXT,
  ADD COLUMN IF NOT EXISTS cnic_hash TEXT,
  ADD COLUMN IF NOT EXISTS tracking_code_hash TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS admissions_reference_code_unique_idx
  ON public.admissions (reference_code)
  WHERE reference_code IS NOT NULL;

-- Non-unique index so a parent/guardian CNIC can apply for multiple children
CREATE INDEX IF NOT EXISTS admissions_cnic_hash_idx
  ON public.admissions (cnic_hash)
  WHERE cnic_hash IS NOT NULL;

-- 2. Durable server/RPC rate-limit ledger (locked from direct browser access)
CREATE TABLE IF NOT EXISTS public.admission_lookup_attempts (
  attempt_key TEXT PRIMARY KEY,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  first_failed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_failed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  blocked_until TIMESTAMPTZ
);

ALTER TABLE public.admission_lookup_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admission_lookup_attempts FROM PUBLIC, anon, authenticated;

-- 3. Secure public submission RPC:
--    - Validates required registration fields, DOB/minor consent, and 13-digit CNIC.
--    - Generates internal reference_code (ADM-<UUID>) AND private CSPRNG 4-char
--      tracking_code ([A-Z][0-9][A-Z][0-9]) using rejection-sampled gen_random_bytes.
--    - Stores cnic_masked, SHA-256(cnic), and bcrypt(tracking_code) without
--      ever persisting raw CNIC or raw tracking code.
--    - Returns tracking_code once for confirmation UI; reference_code stays internal.
DROP FUNCTION IF EXISTS public.submit_public_admission(JSONB);

CREATE OR REPLACE FUNCTION public.submit_public_admission(p_payload JSONB)
RETURNS TABLE (
  id UUID,
  reference_code TEXT,
  tracking_code TEXT,
  status TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = extensions, public, pg_catalog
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
  v_cnic_raw            TEXT := pg_catalog.btrim(COALESCE(p_payload->>'cnic', ''));
  v_cnic_digits         TEXT;
  v_cnic_masked         TEXT;
  v_cnic_hash           TEXT;
  v_requested_program   TEXT := pg_catalog.btrim(COALESCE(p_payload->>'requested_program', ''));
  v_experience_level    TEXT := pg_catalog.btrim(COALESCE(p_payload->>'experience_level', ''));
  v_preferred_batch     TEXT := pg_catalog.btrim(COALESCE(p_payload->>'preferred_batch', ''));
  v_additional_message  TEXT := NULLIF(pg_catalog.btrim(COALESCE(p_payload->>'additional_message', '')), '');
  v_guardian_consent    BOOLEAN := COALESCE((p_payload->>'guardian_consent')::BOOLEAN, FALSE);
  v_privacy_consent     BOOLEAN := COALESCE((p_payload->>'privacy_consent')::BOOLEAN, FALSE);
  v_photography_consent BOOLEAN := COALESCE((p_payload->>'photography_consent')::BOOLEAN, FALSE);
  v_reference_code      TEXT := 'ADM-' || pg_catalog.upper(pg_catalog.gen_random_uuid()::pg_catalog.text);
  v_letters             CONSTANT TEXT := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  v_digits              CONSTANT TEXT := '0123456789';
  v_byte                INTEGER;
  v_c1                  TEXT;
  v_c2                  TEXT;
  v_c3                  TEXT;
  v_c4                  TEXT;
  v_tracking_code       TEXT;
  v_tracking_hash       TEXT;
BEGIN
  IF v_dob_raw = '' THEN
    RAISE EXCEPTION 'Date of birth is required.' USING ERRCODE = '23514';
  END IF;

  v_dob := v_dob_raw::DATE;
  IF v_dob > CURRENT_DATE THEN
    RAISE EXCEPTION 'Date of birth cannot be in the future.' USING ERRCODE = '23514';
  END IF;

  IF v_cnic_raw = '' OR v_cnic_raw !~ '^[\d\s-]+$' THEN
    RAISE EXCEPTION 'Please provide a valid 13-digit CNIC.' USING ERRCODE = '23514';
  END IF;

  v_cnic_digits := pg_catalog.regexp_replace(v_cnic_raw, '\D', '', 'g');
  IF v_cnic_digits !~ '^\d{13}$' THEN
    RAISE EXCEPTION 'CNIC must contain exactly 13 digits.' USING ERRCODE = '23514';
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

  -- Generate unbiased [A-Z][0-9][A-Z][0-9] code via CSPRNG rejection sampling
  LOOP
    v_byte := pg_catalog.get_byte(gen_random_bytes(1), 0);
    EXIT WHEN v_byte < 234; -- 9 * 26 = 234
  END LOOP;
  v_c1 := pg_catalog.substr(v_letters, (v_byte % 26) + 1, 1);

  LOOP
    v_byte := pg_catalog.get_byte(gen_random_bytes(1), 0);
    EXIT WHEN v_byte < 250; -- 25 * 10 = 250
  END LOOP;
  v_c2 := pg_catalog.substr(v_digits, (v_byte % 10) + 1, 1);

  LOOP
    v_byte := pg_catalog.get_byte(gen_random_bytes(1), 0);
    EXIT WHEN v_byte < 234;
  END LOOP;
  v_c3 := pg_catalog.substr(v_letters, (v_byte % 26) + 1, 1);

  LOOP
    v_byte := pg_catalog.get_byte(gen_random_bytes(1), 0);
    EXIT WHEN v_byte < 250;
  END LOOP;
  v_c4 := pg_catalog.substr(v_digits, (v_byte % 10) + 1, 1);

  v_tracking_code := v_c1 || v_c2 || v_c3 || v_c4;
  v_tracking_hash := crypt(v_tracking_code, gen_salt('bf', 8));

  v_cnic_masked := pg_catalog.substr(v_cnic_digits, 1, 5) || '-*******-' || pg_catalog.substr(v_cnic_digits, 13, 1);
  v_cnic_hash := pg_catalog.encode(digest(v_cnic_digits, 'sha256'), 'hex');

  RETURN QUERY
  INSERT INTO public.admissions (
    reference_code,
    cnic_masked,
    cnic_hash,
    tracking_code_hash,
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
    v_cnic_masked,
    v_cnic_hash,
    v_tracking_hash,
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
    v_tracking_code AS tracking_code,
    admissions.status,
    admissions.created_at;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_public_admission(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_public_admission(JSONB) TO anon, authenticated;

-- 4. Secure Track Application RPC:
--    - Matches SHA-256(CNIC) + bcrypt tracking_code_hash.
--    - Enforces persistent progressive rate limits on repeated failed attempts.
--    - Returns ONLY status and created_at (never PII, reference_code, or CNIC).
DROP FUNCTION IF EXISTS public.lookup_application_status(TEXT, TEXT);
DROP FUNCTION IF EXISTS public.lookup_application_status(TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.lookup_application_status(
  p_cnic TEXT,
  p_tracking_code TEXT,
  p_client_key TEXT DEFAULT NULL
)
RETURNS TABLE (
  found BOOLEAN,
  rate_limited BOOLEAN,
  retry_after_seconds INTEGER,
  status TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = extensions, public, pg_catalog
AS $$
DECLARE
  v_now                 TIMESTAMPTZ := clock_timestamp();
  v_cnic_digits         TEXT := pg_catalog.regexp_replace(COALESCE(p_cnic, ''), '\D', '', 'g');
  v_code_upper          TEXT := pg_catalog.upper(pg_catalog.btrim(COALESCE(p_tracking_code, '')));
  v_cnic_hash           TEXT;
  v_cnic_key            TEXT;
  v_ip_key              TEXT;
  v_blocked_until       TIMESTAMPTZ;
  v_retry_seconds       INTEGER := 0;
  v_matched_status      TEXT;
  v_matched_created_at  TIMESTAMPTZ;
  v_key                 TEXT;
  v_failures            INTEGER;
  v_block_interval      INTERVAL;
BEGIN
  IF v_cnic_digits !~ '^\d{13}$' OR v_code_upper !~ '^[A-Z][0-9][A-Z][0-9]$' THEN
    RETURN QUERY SELECT FALSE, FALSE, 0, NULL::TEXT, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;

  v_cnic_hash := pg_catalog.encode(digest(v_cnic_digits, 'sha256'), 'hex');
  v_cnic_key := 'cnic:' || v_cnic_hash;
  v_ip_key := CASE
    WHEN NULLIF(pg_catalog.btrim(COALESCE(p_client_key, '')), '') IS NOT NULL
      THEN 'ip:' || pg_catalog.left(pg_catalog.btrim(p_client_key), 128)
    ELSE NULL
  END;

  SELECT MAX(a.blocked_until)
  INTO v_blocked_until
  FROM public.admission_lookup_attempts a
  WHERE (a.attempt_key = v_cnic_key OR (v_ip_key IS NOT NULL AND a.attempt_key = v_ip_key))
    AND a.blocked_until IS NOT NULL
    AND a.blocked_until > v_now;

  IF v_blocked_until IS NOT NULL THEN
    v_retry_seconds := GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_blocked_until - v_now)))::INTEGER);
    RETURN QUERY SELECT FALSE, TRUE, v_retry_seconds, NULL::TEXT, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;

  SELECT a.status, a.created_at
  INTO v_matched_status, v_matched_created_at
  FROM public.admissions a
  WHERE a.cnic_hash = v_cnic_hash
    AND a.tracking_code_hash IS NOT NULL
    AND a.tracking_code_hash = crypt(v_code_upper, a.tracking_code_hash)
  ORDER BY a.created_at DESC
  LIMIT 1;

  IF v_matched_status IS NOT NULL THEN
    DELETE FROM public.admission_lookup_attempts
    WHERE attempt_key = v_cnic_key
       OR (v_ip_key IS NOT NULL AND attempt_key = v_ip_key);

    RETURN QUERY SELECT TRUE, FALSE, 0, v_matched_status, v_matched_created_at;
    RETURN;
  END IF;

  -- Record failed lookup with progressive lockout
  FOREACH v_key IN ARRAY ARRAY[v_cnic_key, v_ip_key]
  LOOP
    CONTINUE WHEN v_key IS NULL;

    INSERT INTO public.admission_lookup_attempts (
      attempt_key,
      failed_attempts,
      first_failed_at,
      last_failed_at,
      blocked_until
    )
    VALUES (v_key, 1, v_now, v_now, NULL)
    ON CONFLICT (attempt_key) DO UPDATE
    SET
      failed_attempts = CASE
        WHEN admission_lookup_attempts.first_failed_at < (v_now - INTERVAL '15 minutes')
          AND (admission_lookup_attempts.blocked_until IS NULL OR admission_lookup_attempts.blocked_until <= v_now)
          THEN 1
        ELSE admission_lookup_attempts.failed_attempts + 1
      END,
      first_failed_at = CASE
        WHEN admission_lookup_attempts.first_failed_at < (v_now - INTERVAL '15 minutes')
          AND (admission_lookup_attempts.blocked_until IS NULL OR admission_lookup_attempts.blocked_until <= v_now)
          THEN v_now
        ELSE admission_lookup_attempts.first_failed_at
      END,
      last_failed_at = v_now
    RETURNING failed_attempts INTO v_failures;

    v_block_interval := CASE
      WHEN v_failures >= 12 THEN INTERVAL '15 minutes'
      WHEN v_failures >= 8 THEN INTERVAL '5 minutes'
      WHEN v_failures >= 5 THEN INTERVAL '30 seconds'
      ELSE NULL
    END;

    IF v_block_interval IS NOT NULL THEN
      UPDATE public.admission_lookup_attempts
      SET blocked_until = v_now + v_block_interval
      WHERE attempt_key = v_key;

      v_retry_seconds := GREATEST(v_retry_seconds, EXTRACT(EPOCH FROM v_block_interval)::INTEGER);
    END IF;
  END LOOP;

  IF v_retry_seconds > 0 THEN
    RETURN QUERY SELECT FALSE, TRUE, v_retry_seconds, NULL::TEXT, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;

  RETURN QUERY SELECT FALSE, FALSE, 0, NULL::TEXT, NULL::TIMESTAMPTZ;
END;
$$;

REVOKE ALL ON FUNCTION public.lookup_application_status(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_application_status(TEXT, TEXT, TEXT) TO anon, authenticated;
