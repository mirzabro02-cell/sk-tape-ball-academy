-- =============================================================================
-- SK TAPE BALL ACADEMY — ADMISSIONS CNIC HMAC & PRIVATE 4-CHAR TRACKING MIGRATION
-- (UNEXECUTED — FOR REVIEW ONLY; DO NOT EXECUTE AUTOMATICALLY)
-- =============================================================================
-- Purpose : 1. Store only masked CNIC (e.g. 35202-*******-1), server-computed
--              keyed HMAC-SHA256 cnic_hash (no plaintext CNIC or unsalted
--              SHA-256 ever touches Postgres), and bcrypt tracking_code_hash.
--           2. Preserve existing admissions rows, existing internal
--              reference_code values/triggers (trg_admissions_set_ref_code),
--              existing RLS policies, and admin workflows.
--           3. Generate private 4-character tracking code ([A-Z][0-9][A-Z][0-9])
--              using CSPRNG (extensions.gen_random_bytes with rejection sampling).
--           4. Harden ALL SECURITY DEFINER functions with SET search_path = ''
--              and full schema qualification (pg_catalog.*, extensions.*,
--              public.*, private.*, vault.*).
--           5. Prevent direct public PostgREST RPC calls from bypassing
--              server-side rate limits or spoofing client IP keys by requiring
--              a short-lived server HMAC attestation verified against Supabase
--              Vault secret 'admissions_gateway_secret' (or locked-down fallback
--              private.admissions_gateway_secrets) + server-derived p_ip_hash.
--
-- Phase 1 vs Phase 2 (Server Credential Rollout):
--   Because SUPABASE_SERVICE_ROLE_KEY is not yet configured in the Express
--   server environment (server.ts temporarily falls back to anon key), this
--   migration keeps EXECUTE granted to anon, authenticated on the two RPCs,
--   while blocking unauthenticated direct calls via the gateway HMAC signature.
--   Once SUPABASE_SERVICE_ROLE_KEY is configured and verified on the server,
--   run the commented Phase 2 block at the bottom of this file to revoke anon
--   and authenticated EXECUTE privileges completely.
-- =============================================================================

-- 0. Optional read-only inspection queries (run separately BEFORE applying):
--    -- Inspect existing overloads for submit_public_admission / lookup_application_status:
--    SELECT n.nspname AS schema_name,
--           p.proname AS function_name,
--           pg_catalog.pg_get_function_identity_arguments(p.oid) AS args,
--           pg_catalog.pg_get_function_result(p.oid) AS returns,
--           p.prosecdef AS security_definer,
--           p.proconfig AS function_settings
--    FROM pg_catalog.pg_proc p
--    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
--    WHERE n.nspname = 'public'
--      AND p.proname IN ('submit_public_admission', 'lookup_application_status');
--
--    -- Inspect any dependent objects referencing those functions:
--    SELECT d.classid::pg_catalog.regclass AS dependent_type,
--           d.objid,
--           p.proname AS referenced_function,
--           pg_catalog.pg_get_function_identity_arguments(p.oid) AS args
--    FROM pg_catalog.pg_depend d
--    JOIN pg_catalog.pg_proc p ON p.oid = d.refobjid
--    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
--    WHERE d.refclassid = 'pg_catalog.pg_proc'::pg_catalog.regclass
--      AND n.nspname = 'public'
--      AND p.proname IN ('submit_public_admission', 'lookup_application_status');

-- 1. Ensure pgcrypto is installed in extensions schema for SET search_path = ''
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

DO $$
DECLARE
  v_ext_schema TEXT;
BEGIN
  SELECT n.nspname
  INTO v_ext_schema
  FROM pg_catalog.pg_extension e
  JOIN pg_catalog.pg_namespace n ON n.oid = e.extnamespace
  WHERE e.extname = 'pgcrypto';

  IF v_ext_schema IS DISTINCT FROM 'extensions' THEN
    RAISE EXCEPTION
      'pgcrypto extension is installed in schema "%", expected "extensions". Move or recreate pgcrypto in extensions before running this migration.',
      COALESCE(v_ext_schema, '<missing>');
  END IF;
END;
$$;

-- 2. Verify no unexpected database objects (views, triggers, policies, functions)
--    depend on legacy overloads of submit_public_admission or lookup_application_status.
DO $$
DECLARE
  v_dep_count INTEGER;
BEGIN
  SELECT pg_catalog.count(*)::INTEGER
  INTO v_dep_count
  FROM pg_catalog.pg_depend d
  JOIN pg_catalog.pg_proc p ON p.oid = d.refobjid
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE d.refclassid = 'pg_catalog.pg_proc'::pg_catalog.regclass
    AND d.deptype IN ('n', 'a', 'i')
    AND d.classid <> 'pg_catalog.pg_proc'::pg_catalog.regclass
    AND n.nspname = 'public'
    AND p.proname IN ('submit_public_admission', 'lookup_application_status');

  IF v_dep_count > 0 THEN
    RAISE EXCEPTION
      'Aborting migration: % dependent database object(s) reference submit_public_admission or lookup_application_status. Inspect pg_depend before dropping.',
      v_dep_count;
  END IF;
END;
$$;

-- 3. Additive, nullable columns on public.admissions (preserves all existing rows & reference_code)
ALTER TABLE public.admissions
  ADD COLUMN IF NOT EXISTS reference_code TEXT,
  ADD COLUMN IF NOT EXISTS cnic_masked TEXT,
  ADD COLUMN IF NOT EXISTS cnic_hash TEXT,
  ADD COLUMN IF NOT EXISTS tracking_code_hash TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS admissions_reference_code_unique_idx
  ON public.admissions (reference_code)
  WHERE reference_code IS NOT NULL;

-- Non-unique index so a parent/guardian CNIC can register multiple children
CREATE INDEX IF NOT EXISTS admissions_cnic_hash_idx
  ON public.admissions (cnic_hash)
  WHERE cnic_hash IS NOT NULL;

-- 4. Durable DB-side rate-limit ledgers (locked from direct browser/API access)
CREATE TABLE IF NOT EXISTS public.admission_lookup_attempts (
  attempt_key TEXT PRIMARY KEY,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  first_failed_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  last_failed_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  blocked_until TIMESTAMPTZ
);

ALTER TABLE public.admission_lookup_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admission_lookup_attempts FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.admission_submit_attempts (
  ip_hash TEXT PRIMARY KEY,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  last_attempt_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

ALTER TABLE public.admission_submit_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admission_submit_attempts FROM PUBLIC, anon, authenticated;

-- 5. Locked-down private schema for fallback gateway secret storage (not exposed by PostgREST)
--    Primary secret source is Supabase Vault (vault.decrypted_secrets where name = 'admissions_gateway_secret').
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS private.admissions_gateway_secrets (
  secret_name TEXT PRIMARY KEY,
  secret_value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

ALTER TABLE private.admissions_gateway_secrets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.admissions_gateway_secrets FROM PUBLIC, anon, authenticated;

-- 6. Internal gateway attestation verifier (SECURITY DEFINER, SET search_path = '')
--    Not callable by PUBLIC, anon, or authenticated directly.
CREATE OR REPLACE FUNCTION private.assert_admissions_gateway_sig(
  p_scope TEXT,
  p_ts BIGINT,
  p_ip_hash TEXT,
  p_subject TEXT,
  p_sig TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now_epoch       BIGINT := pg_catalog.floor(pg_catalog.date_part('epoch', pg_catalog.clock_timestamp()))::BIGINT;
  v_gateway_secret  TEXT;
  v_expected_hex    TEXT;
  v_cmp_key         BYTEA;
  v_sig_mac         BYTEA;
  v_expected_mac    BYTEA;
BEGIN
  IF p_ts IS NULL OR pg_catalog.abs(v_now_epoch - p_ts) > 90 THEN
    RAISE EXCEPTION 'Unauthorized or expired admission gateway request.'
      USING ERRCODE = '42501';
  END IF;

  IF COALESCE(p_ip_hash, '') !~ '^[0-9a-f]{64}$'
     OR COALESCE(p_sig, '') !~ '^[0-9a-f]{64}$'
  THEN
    RAISE EXCEPTION 'Invalid admission gateway attestation.'
      USING ERRCODE = '42501';
  END IF;

  -- Prefer Supabase Vault secret ('admissions_gateway_secret') if Vault is available
  IF pg_catalog.to_regclass('vault.decrypted_secrets') IS NOT NULL THEN
    BEGIN
      EXECUTE 'SELECT ds.decrypted_secret FROM vault.decrypted_secrets ds WHERE ds.name = $1 LIMIT 1'
        INTO v_gateway_secret
        USING 'admissions_gateway_secret';
    EXCEPTION
      WHEN insufficient_privilege THEN
        v_gateway_secret := NULL;
    END;
  END IF;

  -- Fallback to locked-down private.admissions_gateway_secrets when Vault is unavailable/unpopulated
  IF v_gateway_secret IS NULL OR pg_catalog.char_length(pg_catalog.btrim(v_gateway_secret)) < 32 THEN
    SELECT s.secret_value
    INTO v_gateway_secret
    FROM private.admissions_gateway_secrets s
    WHERE s.secret_name = 'admissions_gateway_secret'
    LIMIT 1;
  END IF;

  IF v_gateway_secret IS NULL OR pg_catalog.char_length(pg_catalog.btrim(v_gateway_secret)) < 32 THEN
    RAISE EXCEPTION 'Admissions gateway secret is not configured in Supabase Vault or private.admissions_gateway_secrets.'
      USING ERRCODE = '42501';
  END IF;

  v_expected_hex := pg_catalog.encode(
    extensions.hmac(
      pg_catalog.convert_to(
        p_scope || ':v1:' || p_ts::pg_catalog.text || ':' || p_ip_hash || ':' || COALESCE(p_subject, ''),
        'UTF8'
      ),
      pg_catalog.convert_to(v_gateway_secret, 'UTF8'),
      'sha256'::pg_catalog.text
    ),
    'hex'
  );

  -- Constant-time double-HMAC byte comparison
  v_cmp_key := extensions.gen_random_bytes(32);
  v_sig_mac := extensions.hmac(pg_catalog.decode(p_sig, 'hex'), v_cmp_key, 'sha256'::pg_catalog.text);
  v_expected_mac := extensions.hmac(pg_catalog.decode(v_expected_hex, 'hex'), v_cmp_key, 'sha256'::pg_catalog.text);

  IF v_sig_mac IS DISTINCT FROM v_expected_mac THEN
    RAISE EXCEPTION 'Invalid admission gateway signature.'
      USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION private.assert_admissions_gateway_sig(TEXT, BIGINT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

-- 7. Drop known legacy overloads with RESTRICT (never CASCADE) so unauthenticated
--    legacy signatures cannot bypass gateway attestation or CNIC hashing.
DROP FUNCTION IF EXISTS public.submit_public_admission(JSONB) RESTRICT;
DROP FUNCTION IF EXISTS public.submit_public_admission(JSONB, BIGINT, TEXT, TEXT) RESTRICT;
DROP FUNCTION IF EXISTS public.lookup_application_status(TEXT, TEXT) RESTRICT;
DROP FUNCTION IF EXISTS public.lookup_application_status(TEXT, TEXT, TEXT) RESTRICT;
DROP FUNCTION IF EXISTS public.lookup_application_status(TEXT, TEXT, BIGINT, TEXT, TEXT) RESTRICT;

-- 8. Hardened public submission RPC (SET search_path = ''):
--    - Verifies server-gateway attestation (p_ts, p_ip_hash, p_sig).
--    - Enforces persistent IP-hash submission throttling.
--    - Accepts only cnic_masked and server-computed keyed HMAC cnic_hash
--      (never raw CNIC).
--    - Generates private CSPRNG 4-char tracking_code ([A-Z][0-9][A-Z][0-9]) and
--      stores only bcrypt(tracking_code).
--    - Preserves trg_admissions_set_ref_code() trigger behavior for reference_code.
CREATE OR REPLACE FUNCTION public.submit_public_admission(
  p_payload JSONB,
  p_ts BIGINT,
  p_ip_hash TEXT,
  p_sig TEXT
)
RETURNS TABLE (
  id UUID,
  reference_code TEXT,
  tracking_code TEXT,
  status TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now                 TIMESTAMPTZ := pg_catalog.clock_timestamp();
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
  v_cnic_masked         TEXT := pg_catalog.btrim(COALESCE(p_payload->>'cnic_masked', ''));
  v_cnic_hash           TEXT := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_payload->>'cnic_hash', '')));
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
  v_submit_count        INTEGER;
BEGIN
  IF v_cnic_masked !~ '^\d{5}-\*{7}-\d{1}$' OR v_cnic_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid CNIC digest payload.' USING ERRCODE = '23514';
  END IF;

  PERFORM private.assert_admissions_gateway_sig(
    'submit',
    p_ts,
    p_ip_hash,
    v_cnic_hash || ':' || v_cnic_masked,
    p_sig
  );

  INSERT INTO public.admission_submit_attempts (
    ip_hash,
    attempt_count,
    window_started_at,
    last_attempt_at
  )
  VALUES (p_ip_hash, 1, v_now, v_now)
  ON CONFLICT (ip_hash) DO UPDATE
  SET
    attempt_count = CASE
      WHEN public.admission_submit_attempts.window_started_at < (v_now - INTERVAL '15 minutes')
        THEN 1
      ELSE public.admission_submit_attempts.attempt_count + 1
    END,
    window_started_at = CASE
      WHEN public.admission_submit_attempts.window_started_at < (v_now - INTERVAL '15 minutes')
        THEN v_now
      ELSE public.admission_submit_attempts.window_started_at
    END,
    last_attempt_at = v_now
  RETURNING attempt_count INTO v_submit_count;

  IF v_submit_count > 15 THEN
    RAISE EXCEPTION 'Too many registration submissions. Please wait before submitting again.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_dob_raw = '' THEN
    RAISE EXCEPTION 'Date of birth is required.' USING ERRCODE = '23514';
  END IF;

  v_dob := v_dob_raw::pg_catalog.date;
  IF v_dob > CURRENT_DATE THEN
    RAISE EXCEPTION 'Date of birth cannot be in the future.' USING ERRCODE = '23514';
  END IF;

  v_is_minor := v_dob > (CURRENT_DATE - INTERVAL '18 years')::pg_catalog.date;
  v_age := pg_catalog.date_part('year', pg_catalog.age(CURRENT_DATE::pg_catalog.timestamp, v_dob::pg_catalog.timestamp))::INTEGER;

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
    v_byte := pg_catalog.get_byte(extensions.gen_random_bytes(1), 0);
    EXIT WHEN v_byte < 234; -- 9 * 26 = 234
  END LOOP;
  v_c1 := pg_catalog.substr(v_letters, (v_byte % 26) + 1, 1);

  LOOP
    v_byte := pg_catalog.get_byte(extensions.gen_random_bytes(1), 0);
    EXIT WHEN v_byte < 250; -- 25 * 10 = 250
  END LOOP;
  v_c2 := pg_catalog.substr(v_digits, (v_byte % 10) + 1, 1);

  LOOP
    v_byte := pg_catalog.get_byte(extensions.gen_random_bytes(1), 0);
    EXIT WHEN v_byte < 234;
  END LOOP;
  v_c3 := pg_catalog.substr(v_letters, (v_byte % 26) + 1, 1);

  LOOP
    v_byte := pg_catalog.get_byte(extensions.gen_random_bytes(1), 0);
    EXIT WHEN v_byte < 250;
  END LOOP;
  v_c4 := pg_catalog.substr(v_digits, (v_byte % 10) + 1, 1);

  v_tracking_code := v_c1 || v_c2 || v_c3 || v_c4;
  v_tracking_hash := extensions.crypt(
    v_tracking_code,
    extensions.gen_salt('bf'::pg_catalog.text, 8)
  );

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

REVOKE ALL ON FUNCTION public.submit_public_admission(JSONB, BIGINT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_public_admission(JSONB, BIGINT, TEXT, TEXT) TO anon, authenticated, service_role;

-- 9. Hardened Track Application RPC (SET search_path = ''):
--    - Verifies server-gateway attestation (p_ts, p_ip_hash, p_sig) BEFORE any
--      lookup or rate-limit bucket update (client cannot supply an arbitrary IP key).
--    - Matches keyed HMAC cnic_hash + bcrypt tracking_code_hash.
--    - Enforces durable progressive lockouts in public.admission_lookup_attempts.
--    - Returns ONLY status and created_at (never PII, reference_code, or CNIC).
CREATE OR REPLACE FUNCTION public.lookup_application_status(
  p_cnic_hash TEXT,
  p_tracking_code TEXT,
  p_ts BIGINT,
  p_ip_hash TEXT,
  p_sig TEXT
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
SET search_path = ''
AS $$
DECLARE
  v_now                 TIMESTAMPTZ := pg_catalog.clock_timestamp();
  v_cnic_hash           TEXT := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_cnic_hash, '')));
  v_code_upper          TEXT := pg_catalog.upper(pg_catalog.btrim(COALESCE(p_tracking_code, '')));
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
  IF v_cnic_hash !~ '^[0-9a-f]{64}$' OR v_code_upper !~ '^[A-Z][0-9][A-Z][0-9]$' THEN
    RAISE EXCEPTION 'Invalid tracking verification parameters.' USING ERRCODE = '22023';
  END IF;

  PERFORM private.assert_admissions_gateway_sig(
    'track',
    p_ts,
    p_ip_hash,
    v_cnic_hash || ':' || v_code_upper,
    p_sig
  );

  v_cnic_key := 'cnic:' || v_cnic_hash;
  v_ip_key := 'ip:' || p_ip_hash;

  SELECT pg_catalog.max(a.blocked_until)
  INTO v_blocked_until
  FROM public.admission_lookup_attempts a
  WHERE a.attempt_key IN (v_cnic_key, v_ip_key)
    AND a.blocked_until IS NOT NULL
    AND a.blocked_until > v_now;

  IF v_blocked_until IS NOT NULL THEN
    v_retry_seconds := GREATEST(
      1,
      pg_catalog.ceil(pg_catalog.date_part('epoch', v_blocked_until - v_now))::INTEGER
    );
    RETURN QUERY SELECT FALSE, TRUE, v_retry_seconds, NULL::TEXT, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;

  SELECT a.status, a.created_at
  INTO v_matched_status, v_matched_created_at
  FROM public.admissions a
  WHERE a.cnic_hash = v_cnic_hash
    AND a.tracking_code_hash IS NOT NULL
    AND a.tracking_code_hash = extensions.crypt(v_code_upper, a.tracking_code_hash)
  ORDER BY a.created_at DESC
  LIMIT 1;

  IF v_matched_status IS NOT NULL THEN
    DELETE FROM public.admission_lookup_attempts
    WHERE attempt_key IN (v_cnic_key, v_ip_key);

    RETURN QUERY SELECT TRUE, FALSE, 0, v_matched_status, v_matched_created_at;
    RETURN;
  END IF;

  FOREACH v_key IN ARRAY ARRAY[v_cnic_key, v_ip_key]
  LOOP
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
        WHEN public.admission_lookup_attempts.first_failed_at < (v_now - INTERVAL '15 minutes')
          AND (
            public.admission_lookup_attempts.blocked_until IS NULL
            OR public.admission_lookup_attempts.blocked_until <= v_now
          )
          THEN 1
        ELSE public.admission_lookup_attempts.failed_attempts + 1
      END,
      first_failed_at = CASE
        WHEN public.admission_lookup_attempts.first_failed_at < (v_now - INTERVAL '15 minutes')
          AND (
            public.admission_lookup_attempts.blocked_until IS NULL
            OR public.admission_lookup_attempts.blocked_until <= v_now
          )
          THEN v_now
        ELSE public.admission_lookup_attempts.first_failed_at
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

      v_retry_seconds := GREATEST(
        v_retry_seconds,
        pg_catalog.date_part('epoch', v_block_interval)::INTEGER
      );
    END IF;
  END LOOP;

  IF v_retry_seconds > 0 THEN
    RETURN QUERY SELECT FALSE, TRUE, v_retry_seconds, NULL::TEXT, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;

  RETURN QUERY SELECT FALSE, FALSE, 0, NULL::TEXT, NULL::TIMESTAMPTZ;
END;
$$;

REVOKE ALL ON FUNCTION public.lookup_application_status(TEXT, TEXT, BIGINT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_application_status(TEXT, TEXT, BIGINT, TEXT, TEXT) TO anon, authenticated, service_role;

-- =============================================================================
-- ONE-TIME SECRET SETUP (RUN IN SUPABASE SQL EDITOR OR DASHBOARD -> VAULT)
-- Replace <YOUR_ADMISSIONS_GATEWAY_SECRET> with the exact 64+ hex secret set in
-- server environment variable ADMISSIONS_GATEWAY_SECRET (never VITE_!).
--
-- Option A (Recommended — Supabase Vault):
--   SELECT vault.create_secret('<YOUR_ADMISSIONS_GATEWAY_SECRET>', 'admissions_gateway_secret');
--
-- Option B (Fallback — locked-down private table if Vault is unavailable):
--   INSERT INTO private.admissions_gateway_secrets (secret_name, secret_value)
--   VALUES ('admissions_gateway_secret', '<YOUR_ADMISSIONS_GATEWAY_SECRET>')
--   ON CONFLICT (secret_name) DO UPDATE
--   SET secret_value = EXCLUDED.secret_value, updated_at = pg_catalog.now();
-- =============================================================================

-- =============================================================================
-- PHASE 2 (DO NOT RUN YET):
-- Run ONLY AFTER setting SUPABASE_SERVICE_ROLE_KEY on the Express server and
-- verifying /api/admissions/submit and /api/admissions/track work via service_role:
--
-- REVOKE EXECUTE ON FUNCTION public.submit_public_admission(JSONB, BIGINT, TEXT, TEXT) FROM anon, authenticated;
-- REVOKE EXECUTE ON FUNCTION public.lookup_application_status(TEXT, TEXT, BIGINT, TEXT, TEXT) FROM anon, authenticated;
-- GRANT EXECUTE ON FUNCTION public.submit_public_admission(JSONB, BIGINT, TEXT, TEXT) TO service_role;
-- GRANT EXECUTE ON FUNCTION public.lookup_application_status(TEXT, TEXT, BIGINT, TEXT, TEXT) TO service_role;
-- =============================================================================
