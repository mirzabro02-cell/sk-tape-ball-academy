-- =============================================================================
-- SK TAPE BALL ACADEMY — FEE TABLES & SITE_SETTINGS BACKFILL MIGRATION
-- (UNEXECUTED — FOR REVIEW ONLY)
-- =============================================================================
-- PRINCIPLES:
--   1. Does NOT invent or substitute fee data ("Monthly", "All Core Tracks",
--      "Student", "General Training", "Standard Enrollment", "End of Month",
--      "Cash / Academy Desk", "INV-LEGACY", or now() for missing dates).
--   2. Uses "To be confirmed" ONLY where a text column must be populated
--      (fee_packages.name, fee_records.student_name, payments.student_name);
--      all other missing text/date fields (including fee_records.invoice_code
--      and payments.recorded_at) are stored as NULL.
--   3. fee_records.invoice_code is NULLABLE and UNIQUE when non-null.
--   4. Rerunnable WITHOUT silently skipping source rows:
--        - Preflight checks detect duplicate source IDs or duplicate invoice
--          codes BEFORE copying.
--        - Copy block aborts with an explicit error on any duplicate source ID,
--          duplicate non-null invoice_code, or post-copy count mismatch.
--        - Identical source rows re-run cleanly via ON CONFLICT (id) DO NOTHING.
--   5. Keeps public.site_settings, public.batches, and public.students
--      completely untouched (read-only SELECT on site_settings).
--   6. Keeps all RLS policies on the three fee tables strictly admin-only.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. READ-ONLY PREFLIGHT COUNTS, SCHEMA/POLICY AUDIT & COLLISION CHECKS
-- -----------------------------------------------------------------------------

-- 1a. Verify which core/fee tables currently exist
SELECT table_schema, table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN (
    'batches',
    'students',
    'site_settings',
    'fee_packages',
    'fee_records',
    'payments'
  )
ORDER BY table_name;

-- 1b. Inspect existing RLS policies on core and fee tables
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_catalog.pg_policies
WHERE schemaname = 'public'
  AND tablename IN (
    'batches',
    'students',
    'site_settings',
    'fee_packages',
    'fee_records',
    'payments'
  )
ORDER BY tablename, policyname;

-- 1c. Read-only preflight source row counts & missing-field counts
WITH src AS (
  SELECT settings::jsonb AS s
  FROM public.site_settings
  WHERE id = 'default'
)
SELECT
  'feePackages' AS source_slice,
  jsonb_array_length(COALESCE(s->'feePackages', '[]'::jsonb)) AS source_count,
  (
    SELECT count(*)
    FROM jsonb_array_elements(COALESCE(s->'feePackages', '[]'::jsonb)) elem
    WHERE NULLIF(trim(COALESCE(elem->>'id', '')), '') IS NULL
  ) AS missing_source_id_count,
  (
    SELECT count(*)
    FROM jsonb_array_elements(COALESCE(s->'feePackages', '[]'::jsonb)) elem
    WHERE NULLIF(trim(COALESCE(elem->>'name', '')), '') IS NULL
  ) AS missing_required_name_count,
  (
    SELECT count(*)
    FROM jsonb_array_elements(COALESCE(s->'feePackages', '[]'::jsonb)) elem
    WHERE NULLIF(trim(COALESCE(elem->>'programScope', elem->>'program_scope', '')), '') IS NULL
       OR NULLIF(trim(COALESCE(elem->>'billingCycle', elem->>'billing_cycle', '')), '') IS NULL
       OR NULLIF(trim(COALESCE(elem->>'amountPlaceholder', elem->>'amount_label', elem->>'amount_placeholder', '')), '') IS NULL
  ) AS rows_with_nullable_fields
FROM src
UNION ALL
SELECT
  'feeRecords' AS source_slice,
  jsonb_array_length(COALESCE(s->'feeRecords', '[]'::jsonb)) AS source_count,
  (
    SELECT count(*)
    FROM jsonb_array_elements(COALESCE(s->'feeRecords', '[]'::jsonb)) elem
    WHERE NULLIF(trim(COALESCE(elem->>'id', '')), '') IS NULL
  ) AS missing_source_id_count,
  (
    SELECT count(*)
    FROM jsonb_array_elements(COALESCE(s->'feeRecords', '[]'::jsonb)) elem
    WHERE NULLIF(trim(COALESCE(elem->>'studentName', elem->>'student_name', '')), '') IS NULL
  ) AS missing_required_name_count,
  (
    SELECT count(*)
    FROM jsonb_array_elements(COALESCE(s->'feeRecords', '[]'::jsonb)) elem
    WHERE NULLIF(trim(COALESCE(elem->>'invoiceCode', elem->>'invoice_code', '')), '') IS NULL
       OR NULLIF(trim(COALESCE(elem->>'program', '')), '') IS NULL
       OR NULLIF(trim(COALESCE(elem->>'packageName', elem->>'package_name', '')), '') IS NULL
       OR NULLIF(trim(COALESCE(elem->>'amountPlaceholder', elem->>'amount_label', elem->>'amount_placeholder', '')), '') IS NULL
       OR NULLIF(trim(COALESCE(elem->>'dueDateLabel', elem->>'due_date_label', '')), '') IS NULL
  ) AS rows_with_nullable_fields
FROM src
UNION ALL
SELECT
  'paymentHistory' AS source_slice,
  jsonb_array_length(COALESCE(s->'paymentHistory', '[]'::jsonb)) AS source_count,
  (
    SELECT count(*)
    FROM jsonb_array_elements(COALESCE(s->'paymentHistory', '[]'::jsonb)) elem
    WHERE NULLIF(trim(COALESCE(elem->>'id', '')), '') IS NULL
  ) AS missing_source_id_count,
  (
    SELECT count(*)
    FROM jsonb_array_elements(COALESCE(s->'paymentHistory', '[]'::jsonb)) elem
    WHERE NULLIF(trim(COALESCE(elem->>'studentName', elem->>'student_name', '')), '') IS NULL
  ) AS missing_required_name_count,
  (
    SELECT count(*)
    FROM jsonb_array_elements(COALESCE(s->'paymentHistory', '[]'::jsonb)) elem
    WHERE NULLIF(trim(COALESCE(elem->>'invoiceCode', elem->>'invoice_code', '')), '') IS NULL
       OR NULLIF(trim(COALESCE(elem->>'amountPlaceholder', elem->>'amount_label', elem->>'amount_placeholder', '')), '') IS NULL
       OR NULLIF(trim(COALESCE(elem->>'methodPlaceholder', elem->>'method_label', elem->>'method_placeholder', '')), '') IS NULL
       OR NULLIF(trim(COALESCE(elem->>'recorded_at', elem->>'recordedAt', elem->>'recordedLabel', elem->>'recorded_label', '')), '') IS NULL
  ) AS rows_with_nullable_fields
FROM src;

-- 1d. Read-only preflight collision check (must return 0 rows before running copy)
WITH src AS (
  SELECT settings::jsonb AS s
  FROM public.site_settings
  WHERE id = 'default'
),
dup_ids AS (
  SELECT 'feePackages' AS source_slice, trim(elem->>'id') AS collision_value, count(*) AS occurrences
  FROM src, jsonb_array_elements(COALESCE(s->'feePackages', '[]'::jsonb)) elem
  WHERE NULLIF(trim(COALESCE(elem->>'id', '')), '') IS NOT NULL
  GROUP BY 1, 2
  HAVING count(*) > 1
  UNION ALL
  SELECT 'feeRecords' AS source_slice, trim(elem->>'id') AS collision_value, count(*) AS occurrences
  FROM src, jsonb_array_elements(COALESCE(s->'feeRecords', '[]'::jsonb)) elem
  WHERE NULLIF(trim(COALESCE(elem->>'id', '')), '') IS NOT NULL
  GROUP BY 1, 2
  HAVING count(*) > 1
  UNION ALL
  SELECT 'paymentHistory' AS source_slice, trim(elem->>'id') AS collision_value, count(*) AS occurrences
  FROM src, jsonb_array_elements(COALESCE(s->'paymentHistory', '[]'::jsonb)) elem
  WHERE NULLIF(trim(COALESCE(elem->>'id', '')), '') IS NOT NULL
  GROUP BY 1, 2
  HAVING count(*) > 1
),
dup_invoice_codes AS (
  SELECT
    'feeRecords.invoiceCode' AS source_slice,
    NULLIF(trim(COALESCE(elem->>'invoiceCode', elem->>'invoice_code', '')), '') AS collision_value,
    count(*) AS occurrences
  FROM src, jsonb_array_elements(COALESCE(s->'feeRecords', '[]'::jsonb)) elem
  WHERE NULLIF(trim(COALESCE(elem->>'invoiceCode', elem->>'invoice_code', '')), '') IS NOT NULL
  GROUP BY 1, 2
  HAVING count(*) > 1
)
SELECT 'duplicate_source_id' AS collision_type, source_slice, collision_value, occurrences
FROM dup_ids
UNION ALL
SELECT 'duplicate_invoice_code' AS collision_type, source_slice, collision_value, occurrences
FROM dup_invoice_codes;


-- -----------------------------------------------------------------------------
-- 2. CREATE MISSING FEE TABLES ONLY
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.fee_packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  program_scope TEXT,
  billing_cycle TEXT,
  amount_label TEXT,
  status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Active', 'Draft')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fee_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_code TEXT,
  student_name TEXT NOT NULL,
  program TEXT,
  package_name TEXT,
  amount_label TEXT,
  due_date_label TEXT,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (
    status IN ('Paid', 'Pending', 'Overdue')
  ),
  last_payment_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Nullable invoice_code, unique whenever present (multiple NULLs allowed)
CREATE UNIQUE INDEX IF NOT EXISTS fee_records_invoice_code_unique_idx
  ON public.fee_records (invoice_code)
  WHERE invoice_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_code TEXT,
  student_name TEXT NOT NULL,
  amount_label TEXT,
  method_label TEXT,
  recorded_at TIMESTAMPTZ,
  notes TEXT
);


-- -----------------------------------------------------------------------------
-- 3. LEAST-PRIVILEGE GRANTS & ADMIN-ONLY RLS FOR THE THREE FEE TABLES
-- -----------------------------------------------------------------------------

ALTER TABLE public.fee_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.fee_packages FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fee_packages TO authenticated;

REVOKE ALL ON TABLE public.fee_records FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fee_records TO authenticated;

REVOKE ALL ON TABLE public.payments FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.payments TO authenticated;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['fee_packages', 'fee_records', 'payments']
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_catalog.pg_policies
      WHERE schemaname = 'public'
        AND tablename = t
        AND policyname = t || '_admin_select'
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = ''admin''))',
        t || '_admin_select', t
      );
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_catalog.pg_policies
      WHERE schemaname = 'public'
        AND tablename = t
        AND policyname = t || '_admin_insert'
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = ''admin''))',
        t || '_admin_insert', t
      );
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_catalog.pg_policies
      WHERE schemaname = 'public'
        AND tablename = t
        AND policyname = t || '_admin_update'
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = ''admin'')) WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = ''admin''))',
        t || '_admin_update', t
      );
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_catalog.pg_policies
      WHERE schemaname = 'public'
        AND tablename = t
        AND policyname = t || '_admin_delete'
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = ''admin''))',
        t || '_admin_delete', t
      );
    END IF;
  END LOOP;
END $$;


-- -----------------------------------------------------------------------------
-- 4. RERUNNABLE COPY FROM public.site_settings (NO SILENT SKIPS, NO INVENTED DATA)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_settings JSONB;
  v_item JSONB;
  v_ord BIGINT;
  v_raw_id TEXT;
  v_hex TEXT;
  v_id UUID;

  v_pkg_source_ids UUID[] := ARRAY[]::UUID[];
  v_rec_source_ids UUID[] := ARRAY[]::UUID[];
  v_pay_source_ids UUID[] := ARRAY[]::UUID[];

  v_dup_value TEXT;
  v_conflict_code TEXT;
  v_expected_count INT;
  v_actual_count INT;

  -- Fee package variables
  v_pkg_name TEXT;
  v_pkg_scope TEXT;
  v_pkg_cycle TEXT;
  v_pkg_amount TEXT;
  v_pkg_status TEXT;

  -- Fee record variables
  v_invoice_code TEXT;
  v_student_name TEXT;
  v_program TEXT;
  v_package_name TEXT;
  v_amount_label TEXT;
  v_due_date_label TEXT;
  v_fee_status TEXT;
  v_last_payment_note TEXT;

  -- Payment variables
  v_method_label TEXT;
  v_notes TEXT;
  v_raw_recorded TEXT;
  v_recorded_at TIMESTAMPTZ;
BEGIN
  SELECT settings::jsonb
  INTO v_settings
  FROM public.site_settings
  WHERE id = 'default'
  LIMIT 1;

  IF v_settings IS NULL THEN
    RAISE NOTICE 'No public.site_settings row with id=''default'' found; 0 rows copied.';
    RETURN;
  END IF;

  -- Fail loudly on any duplicate source IDs inside site_settings instead of skipping rows
  SELECT trim(elem->>'id')
  INTO v_dup_value
  FROM (
    SELECT elem FROM jsonb_array_elements(COALESCE(v_settings->'feePackages', '[]'::jsonb)) elem
    UNION ALL
    SELECT elem FROM jsonb_array_elements(COALESCE(v_settings->'feeRecords', '[]'::jsonb)) elem
    UNION ALL
    SELECT elem FROM jsonb_array_elements(COALESCE(v_settings->'paymentHistory', '[]'::jsonb)) elem
  ) all_elems
  WHERE NULLIF(trim(COALESCE(elem->>'id', '')), '') IS NOT NULL
  GROUP BY 1
  HAVING count(*) > 1
  LIMIT 1;

  IF v_dup_value IS NOT NULL THEN
    RAISE EXCEPTION 'Migration aborted: duplicate source id "%" detected in site_settings. Resolve duplicate source ids before migrating.', v_dup_value;
  END IF;

  -- Fail loudly on any duplicate non-null invoiceCode inside site_settings
  SELECT NULLIF(trim(COALESCE(elem->>'invoiceCode', elem->>'invoice_code', '')), '')
  INTO v_dup_value
  FROM jsonb_array_elements(COALESCE(v_settings->'feeRecords', '[]'::jsonb)) elem
  WHERE NULLIF(trim(COALESCE(elem->>'invoiceCode', elem->>'invoice_code', '')), '') IS NOT NULL
  GROUP BY 1
  HAVING count(*) > 1
  LIMIT 1;

  IF v_dup_value IS NOT NULL THEN
    RAISE EXCEPTION 'Migration aborted: duplicate invoice_code "%" detected in site_settings.feeRecords. Resolve duplicates before migrating.', v_dup_value;
  END IF;

  -- 4a. Copy feePackages -> public.fee_packages
  IF jsonb_typeof(v_settings->'feePackages') = 'array' THEN
    FOR v_item, v_ord IN
      SELECT value, ordinality
      FROM jsonb_array_elements(v_settings->'feePackages') WITH ORDINALITY
    LOOP
      v_raw_id := COALESCE(NULLIF(trim(v_item->>'id'), ''), 'pkg-idx-' || v_ord::text);
      IF v_raw_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
        v_id := v_raw_id::uuid;
      ELSE
        v_hex := md5('sk_academy:fee_packages:' || v_raw_id);
        v_id := (
          substr(v_hex, 1, 8) || '-' ||
          substr(v_hex, 9, 4) || '-' ||
          '4' || substr(v_hex, 14, 3) || '-' ||
          'a' || substr(v_hex, 18, 3) || '-' ||
          substr(v_hex, 21, 12)
        )::uuid;
      END IF;

      v_pkg_source_ids := array_append(v_pkg_source_ids, v_id);

      v_pkg_name := COALESCE(NULLIF(trim(v_item->>'name'), ''), 'To be confirmed');
      v_pkg_scope := NULLIF(
        trim(COALESCE(v_item->>'programScope', v_item->>'program_scope', '')),
        ''
      );
      v_pkg_cycle := NULLIF(
        trim(COALESCE(v_item->>'billingCycle', v_item->>'billing_cycle', '')),
        ''
      );
      v_pkg_amount := NULLIF(
        trim(
          COALESCE(
            v_item->>'amountPlaceholder',
            v_item->>'amount_label',
            v_item->>'amount_placeholder',
            ''
          )
        ),
        ''
      );
      v_pkg_status := CASE
        WHEN trim(COALESCE(v_item->>'status', '')) = 'Active' THEN 'Active'
        ELSE 'Draft'
      END;

      INSERT INTO public.fee_packages (
        id,
        name,
        program_scope,
        billing_cycle,
        amount_label,
        status
      )
      VALUES (
        v_id,
        v_pkg_name,
        v_pkg_scope,
        v_pkg_cycle,
        v_pkg_amount,
        v_pkg_status
      )
      ON CONFLICT (id) DO NOTHING;
    END LOOP;
  END IF;

  -- 4b. Copy feeRecords -> public.fee_records
  IF jsonb_typeof(v_settings->'feeRecords') = 'array' THEN
    FOR v_item, v_ord IN
      SELECT value, ordinality
      FROM jsonb_array_elements(v_settings->'feeRecords') WITH ORDINALITY
    LOOP
      v_raw_id := COALESCE(NULLIF(trim(v_item->>'id'), ''), 'fee-idx-' || v_ord::text);
      IF v_raw_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
        v_id := v_raw_id::uuid;
      ELSE
        v_hex := md5('sk_academy:fee_records:' || v_raw_id);
        v_id := (
          substr(v_hex, 1, 8) || '-' ||
          substr(v_hex, 9, 4) || '-' ||
          '4' || substr(v_hex, 14, 3) || '-' ||
          'a' || substr(v_hex, 18, 3) || '-' ||
          substr(v_hex, 21, 12)
        )::uuid;
      END IF;

      v_rec_source_ids := array_append(v_rec_source_ids, v_id);

      v_invoice_code := NULLIF(
        trim(COALESCE(v_item->>'invoiceCode', v_item->>'invoice_code', '')),
        ''
      );
      v_student_name := COALESCE(
        NULLIF(trim(COALESCE(v_item->>'studentName', v_item->>'student_name', '')), ''),
        'To be confirmed'
      );
      v_program := NULLIF(trim(COALESCE(v_item->>'program', '')), '');
      v_package_name := NULLIF(
        trim(COALESCE(v_item->>'packageName', v_item->>'package_name', '')),
        ''
      );
      v_amount_label := NULLIF(
        trim(
          COALESCE(
            v_item->>'amountPlaceholder',
            v_item->>'amount_label',
            v_item->>'amount_placeholder',
            ''
          )
        ),
        ''
      );
      v_due_date_label := NULLIF(
        trim(COALESCE(v_item->>'dueDateLabel', v_item->>'due_date_label', '')),
        ''
      );
      v_fee_status := CASE trim(COALESCE(v_item->>'status', ''))
        WHEN 'Paid' THEN 'Paid'
        WHEN 'Overdue' THEN 'Overdue'
        ELSE 'Pending'
      END;
      v_last_payment_note := NULLIF(
        trim(COALESCE(v_item->>'lastPaymentNote', v_item->>'last_payment_note', '')),
        ''
      );

      -- Fail loudly if destination already holds this invoice_code under a different row id
      IF v_invoice_code IS NOT NULL THEN
        SELECT fr.invoice_code
        INTO v_conflict_code
        FROM public.fee_records fr
        WHERE fr.invoice_code = v_invoice_code
          AND fr.id <> v_id
        LIMIT 1;

        IF v_conflict_code IS NOT NULL THEN
          RAISE EXCEPTION 'Migration aborted: fee_records already contains invoice_code "%" with a different id than mapped source id %.', v_conflict_code, v_id;
        END IF;
      END IF;

      INSERT INTO public.fee_records (
        id,
        invoice_code,
        student_name,
        program,
        package_name,
        amount_label,
        due_date_label,
        status,
        last_payment_note
      )
      VALUES (
        v_id,
        v_invoice_code,
        v_student_name,
        v_program,
        v_package_name,
        v_amount_label,
        v_due_date_label,
        v_fee_status,
        v_last_payment_note
      )
      ON CONFLICT (id) DO NOTHING;
    END LOOP;
  END IF;

  -- 4c. Copy paymentHistory -> public.payments
  IF jsonb_typeof(v_settings->'paymentHistory') = 'array' THEN
    FOR v_item, v_ord IN
      SELECT value, ordinality
      FROM jsonb_array_elements(v_settings->'paymentHistory') WITH ORDINALITY
    LOOP
      v_raw_id := COALESCE(NULLIF(trim(v_item->>'id'), ''), 'pay-idx-' || v_ord::text);
      IF v_raw_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
        v_id := v_raw_id::uuid;
      ELSE
        v_hex := md5('sk_academy:payments:' || v_raw_id);
        v_id := (
          substr(v_hex, 1, 8) || '-' ||
          substr(v_hex, 9, 4) || '-' ||
          '4' || substr(v_hex, 14, 3) || '-' ||
          'a' || substr(v_hex, 18, 3) || '-' ||
          substr(v_hex, 21, 12)
        )::uuid;
      END IF;

      v_pay_source_ids := array_append(v_pay_source_ids, v_id);

      v_invoice_code := NULLIF(
        trim(COALESCE(v_item->>'invoiceCode', v_item->>'invoice_code', '')),
        ''
      );
      v_student_name := COALESCE(
        NULLIF(trim(COALESCE(v_item->>'studentName', v_item->>'student_name', '')), ''),
        'To be confirmed'
      );
      v_amount_label := NULLIF(
        trim(
          COALESCE(
            v_item->>'amountPlaceholder',
            v_item->>'amount_label',
            v_item->>'amount_placeholder',
            ''
          )
        ),
        ''
      );
      v_method_label := NULLIF(
        trim(
          COALESCE(
            v_item->>'methodPlaceholder',
            v_item->>'method_label',
            v_item->>'method_placeholder',
            ''
          )
        ),
        ''
      );
      v_notes := NULLIF(trim(COALESCE(v_item->>'notes', '')), '');

      v_raw_recorded := COALESCE(
        NULLIF(trim(v_item->>'recorded_at'), ''),
        NULLIF(trim(v_item->>'recordedAt'), ''),
        NULLIF(trim(v_item->>'recordedLabel'), ''),
        NULLIF(trim(v_item->>'recorded_label'), ''),
        ''
      );

      -- Never replace a missing/unparseable historical payment date with now()
      v_recorded_at := NULL;
      IF v_raw_recorded <> '' AND lower(v_raw_recorded) NOT IN ('recorded', 'to be confirmed') THEN
        BEGIN
          IF v_raw_recorded ~ '^\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}$' THEN
            v_recorded_at := to_timestamp(v_raw_recorded, 'DD Mon YYYY');
          ELSE
            v_recorded_at := v_raw_recorded::timestamptz;
          END IF;
        EXCEPTION WHEN others THEN
          v_recorded_at := NULL;
        END;
      END IF;

      INSERT INTO public.payments (
        id,
        invoice_code,
        student_name,
        amount_label,
        method_label,
        recorded_at,
        notes
      )
      VALUES (
        v_id,
        v_invoice_code,
        v_student_name,
        v_amount_label,
        v_method_label,
        v_recorded_at,
        v_notes
      )
      ON CONFLICT (id) DO NOTHING;
    END LOOP;
  END IF;

  -- Post-copy completeness check: verify no source row was silently skipped
  v_expected_count := COALESCE(array_length(v_pkg_source_ids, 1), 0);
  SELECT count(*) INTO v_actual_count FROM public.fee_packages WHERE id = ANY(v_pkg_source_ids);
  IF v_actual_count <> v_expected_count THEN
    RAISE EXCEPTION 'Migration completeness check failed for fee_packages: expected % source rows present, found %.', v_expected_count, v_actual_count;
  END IF;

  v_expected_count := COALESCE(array_length(v_rec_source_ids, 1), 0);
  SELECT count(*) INTO v_actual_count FROM public.fee_records WHERE id = ANY(v_rec_source_ids);
  IF v_actual_count <> v_expected_count THEN
    RAISE EXCEPTION 'Migration completeness check failed for fee_records: expected % source rows present, found %.', v_expected_count, v_actual_count;
  END IF;

  v_expected_count := COALESCE(array_length(v_pay_source_ids, 1), 0);
  SELECT count(*) INTO v_actual_count FROM public.payments WHERE id = ANY(v_pay_source_ids);
  IF v_actual_count <> v_expected_count THEN
    RAISE EXCEPTION 'Migration completeness check failed for payments: expected % source rows present, found %.', v_expected_count, v_actual_count;
  END IF;
END $$;
