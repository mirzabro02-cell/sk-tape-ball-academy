-- =============================================================================
-- SK TAPE BALL ACADEMY — ADMISSIONS REFERENCE CODE BACKFILL & ENFORCEMENT SQL
-- Status  : FOR REVIEW ONLY — DO NOT EXECUTE WITHOUT APPROVAL
-- Purpose :
--   1. Inspect existing public.admissions rows for missing/duplicate codes and
--      check existing triggers before updating.
--   2. Backfill ONLY rows where reference_code IS NULL or blank using the
--      existing admission ID in the same format as populated rows:
--        'ADM-' || pg_catalog.upper(id::pg_catalog.text)
--      only after verifying zero duplicate/collision conflicts.
--   3. Ensure all future applications always generate and save a non-empty
--      reference_code (via column DEFAULT + NOT NULL + CHECK + unique index).
--   4. Align lookup_application_status so Track Application and Admin Admissions
--      use the exact same saved reference_code (without exposing PII).
-- Safety  :
--   - Does NOT alter any admission column other than reference_code.
--   - Preserves all already-populated reference_code values untouched.
--   - Does NOT modify or drop existing triggers.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- SECTION 1: READ-ONLY PREFLIGHT DIAGNOSTICS (Run first to review live data)
-- -----------------------------------------------------------------------------
SELECT
  COUNT(*) AS total_admissions,
  COUNT(*) FILTER (
    WHERE reference_code IS NULL OR pg_catalog.btrim(reference_code) = ''
  ) AS missing_reference_code_rows,
  COUNT(*) FILTER (
    WHERE reference_code IS NOT NULL AND pg_catalog.btrim(reference_code) <> ''
  ) AS populated_reference_code_rows
FROM public.admissions;

-- Inspect sample populated format (expected: ADM-<UPPERCASE-UUID>)
SELECT id, reference_code, created_at
FROM public.admissions
WHERE reference_code IS NOT NULL
  AND pg_catalog.btrim(reference_code) <> ''
ORDER BY created_at DESC
LIMIT 10;

-- Inspect existing triggers on public.admissions
SELECT tgname, pg_catalog.pg_get_triggerdef(oid, true) AS trigger_def
FROM pg_catalog.pg_trigger
WHERE tgrelid = 'public.admissions'::pg_catalog.regclass
  AND NOT tgisinternal;

-- Duplicate check 1: duplicate admission IDs
SELECT id, COUNT(*) AS row_count
FROM public.admissions
GROUP BY id
HAVING COUNT(*) > 1;

-- Duplicate check 2: duplicate existing reference_code values (case-insensitive)
SELECT pg_catalog.upper(pg_catalog.btrim(reference_code)) AS normalized_ref,
       COUNT(*) AS row_count
FROM public.admissions
WHERE reference_code IS NOT NULL
  AND pg_catalog.btrim(reference_code) <> ''
GROUP BY pg_catalog.upper(pg_catalog.btrim(reference_code))
HAVING COUNT(*) > 1;

-- Duplicate check 3: collisions between proposed ADM-<ID> backfill codes and
-- any existing populated reference_code (or another missing row's candidate)
WITH candidates AS (
  SELECT
    id,
    'ADM-' || pg_catalog.upper(id::pg_catalog.text) AS proposed_ref
  FROM public.admissions
  WHERE reference_code IS NULL
     OR pg_catalog.btrim(reference_code) = ''
)
SELECT
  c.id AS target_id,
  c.proposed_ref,
  a.id AS conflicting_row_id,
  a.reference_code AS conflicting_existing_ref
FROM candidates c
JOIN public.admissions a
  ON a.id <> c.id
 AND (
   pg_catalog.upper(pg_catalog.btrim(COALESCE(a.reference_code, ''))) = c.proposed_ref
   OR (
     (a.reference_code IS NULL OR pg_catalog.btrim(a.reference_code) = '')
     AND ('ADM-' || pg_catalog.upper(a.id::pg_catalog.text)) = c.proposed_ref
   )
 );

-- -----------------------------------------------------------------------------
-- SECTION 2: GUARDED BACKFILL & ENFORCEMENT MIGRATION (Transactional)
-- -----------------------------------------------------------------------------
BEGIN;

-- Ensure column exists if not yet created
ALTER TABLE public.admissions
  ADD COLUMN IF NOT EXISTS reference_code TEXT;

-- Atomic duplicate guard: aborts the transaction with zero changes if any
-- duplicate ID, duplicate existing reference_code, or ADM-<ID> collision exists
DO $$
DECLARE
  v_dup_id_count        INTEGER;
  v_dup_existing_count  INTEGER;
  v_collision_count     INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_dup_id_count
  FROM (
    SELECT id
    FROM public.admissions
    GROUP BY id
    HAVING COUNT(*) > 1
  ) d;

  IF v_dup_id_count > 0 THEN
    RAISE EXCEPTION 'Backfill aborted: % duplicate admission id(s) found.', v_dup_id_count;
  END IF;

  SELECT COUNT(*) INTO v_dup_existing_count
  FROM (
    SELECT pg_catalog.upper(pg_catalog.btrim(reference_code)) AS norm_ref
    FROM public.admissions
    WHERE reference_code IS NOT NULL
      AND pg_catalog.btrim(reference_code) <> ''
    GROUP BY pg_catalog.upper(pg_catalog.btrim(reference_code))
    HAVING COUNT(*) > 1
  ) e;

  IF v_dup_existing_count > 0 THEN
    RAISE EXCEPTION 'Backfill aborted: % duplicate existing reference_code group(s) found.', v_dup_existing_count;
  END IF;

  WITH candidates AS (
    SELECT
      id,
      'ADM-' || pg_catalog.upper(id::pg_catalog.text) AS proposed_ref
    FROM public.admissions
    WHERE reference_code IS NULL
       OR pg_catalog.btrim(reference_code) = ''
  )
  SELECT COUNT(*) INTO v_collision_count
  FROM candidates c
  JOIN public.admissions a
    ON a.id <> c.id
   AND (
     pg_catalog.upper(pg_catalog.btrim(COALESCE(a.reference_code, ''))) = c.proposed_ref
     OR (
       (a.reference_code IS NULL OR pg_catalog.btrim(a.reference_code) = '')
       AND ('ADM-' || pg_catalog.upper(a.id::pg_catalog.text)) = c.proposed_ref
     )
   );

  IF v_collision_count > 0 THEN
    RAISE EXCEPTION 'Backfill aborted: % ADM-<ID> reference_code collision(s) detected.', v_collision_count;
  END IF;
END;
$$;

-- Backfill ONLY rows with missing/blank reference_code; alter NO other columns
UPDATE public.admissions
SET reference_code = 'ADM-' || pg_catalog.upper(id::pg_catalog.text)
WHERE reference_code IS NULL
   OR pg_catalog.btrim(reference_code) = '';

-- Ensure all future inserts default to ADM-<UUID> even if reference_code is omitted
ALTER TABLE public.admissions
  ALTER COLUMN reference_code
  SET DEFAULT ('ADM-' || pg_catalog.upper(pg_catalog.gen_random_uuid()::pg_catalog.text));

-- Prevent any future row from saving NULL or blank reference_code
ALTER TABLE public.admissions
  ALTER COLUMN reference_code SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.admissions'::pg_catalog.regclass
      AND conname = 'chk_admissions_reference_code_nonempty'
  ) THEN
    ALTER TABLE public.admissions
      ADD CONSTRAINT chk_admissions_reference_code_nonempty
      CHECK (pg_catalog.btrim(reference_code) <> '');
  END IF;
END;
$$;

-- Preserve existing unique index and enforce case-insensitive uniqueness
CREATE UNIQUE INDEX IF NOT EXISTS admissions_reference_code_unique_idx
  ON public.admissions (reference_code)
  WHERE reference_code IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS admissions_reference_code_upper_unique_idx
  ON public.admissions (pg_catalog.upper(pg_catalog.btrim(reference_code)));

-- Align Track Application RPC to match and return the exact saved reference_code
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
  v_match_digits TEXT;
  v_use_last10   BOOLEAN;
BEGIN
  IF v_clean_ref = '' OR pg_catalog.length(v_clean_digits) < 7 THEN
    RETURN;
  END IF;

  v_ref_upper := pg_catalog.upper(v_clean_ref);
  v_use_last10 := pg_catalog.length(v_clean_digits) >= 10;
  v_match_digits := CASE
    WHEN v_use_last10 THEN pg_catalog.right(v_clean_digits, 10)
    ELSE v_clean_digits
  END;

  RETURN QUERY
  SELECT
    pg_catalog.btrim(a.reference_code) AS reference_code,
    a.status,
    a.created_at
  FROM public.admissions a
  WHERE NULLIF(pg_catalog.btrim(a.reference_code), '') IS NOT NULL
    AND pg_catalog.upper(pg_catalog.btrim(a.reference_code)) = v_ref_upper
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

COMMIT;
