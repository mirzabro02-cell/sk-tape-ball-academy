-- =============================================================================
-- SK TAPE BALL ACADEMY — BATCHES, FEES & SITE SETTINGS MIGRATION (UNEXECUTED)
-- =============================================================================
-- IMPORTANT:
--   1. This SQL file has NOT been executed against any database.
--   2. Review the read-only inspection queries below in your Supabase SQL Editor
--      before running the DDL / RLS statements.
--   3. Student-to-batch assignment uses public.students.batch_id (UUID).
--      Do NOT add a duplicate assigned_student_ids column to public.batches.
--   4. Does NOT insert sample data, weaken RLS, or use service_role keys.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. READ-ONLY INSPECTION CHECKS (run first to verify current live schema)
-- -----------------------------------------------------------------------------
SELECT table_schema, table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN (
    'batches',
    'students',
    'fee_packages',
    'fee_records',
    'payments',
    'site_settings'
  )
ORDER BY table_name;

SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN (
    'batches',
    'students',
    'fee_packages',
    'fee_records',
    'payments',
    'site_settings'
  )
ORDER BY table_name, ordinal_position;


-- -----------------------------------------------------------------------------
-- 2. MINIMAL TABLE DEFINITIONS (exact columns used by supabaseAcademyService.ts)
-- -----------------------------------------------------------------------------

-- 2a. Training Batches (NO assigned_student_ids column; linked via students.batch_id)
CREATE TABLE IF NOT EXISTS public.batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  program_title TEXT NOT NULL,
  coach_id UUID,
  coach_name TEXT NOT NULL DEFAULT 'To Be Assigned',
  capacity INTEGER NOT NULL DEFAULT 15 CHECK (capacity >= 1),
  timing_label TEXT NOT NULL DEFAULT 'Schedule to be set',
  status TEXT NOT NULL DEFAULT 'Open' CHECK (
    status IN ('Open', 'Full', 'Upcoming', 'Archived')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2b. Fee Packages
CREATE TABLE IF NOT EXISTS public.fee_packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  program_scope TEXT NOT NULL,
  billing_cycle TEXT NOT NULL,
  amount_label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Active', 'Draft')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2c. Student Fee Records / Invoices
CREATE TABLE IF NOT EXISTS public.fee_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_code TEXT UNIQUE NOT NULL,
  student_name TEXT NOT NULL,
  program TEXT NOT NULL,
  package_name TEXT NOT NULL,
  amount_label TEXT NOT NULL,
  due_date_label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (
    status IN ('Paid', 'Pending', 'Overdue')
  ),
  last_payment_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2d. Payment History Log
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_code TEXT NOT NULL,
  student_name TEXT NOT NULL,
  amount_label TEXT NOT NULL,
  method_label TEXT NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  notes TEXT NOT NULL DEFAULT ''
);

-- 2e. Site Settings / Public CMS Snapshot
CREATE TABLE IF NOT EXISTS public.site_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  settings JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);


-- -----------------------------------------------------------------------------
-- 3. LEAST-PRIVILEGE GRANTS & ROW LEVEL SECURITY
-- -----------------------------------------------------------------------------

-- Batches, Fee Packages, Fee Records, Payments: strictly admin-only
ALTER TABLE public.batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.batches FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.batches TO authenticated;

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
  FOREACH t IN ARRAY ARRAY['batches', 'fee_packages', 'fee_records', 'payments']
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = t AND policyname = t || '_admin_select'
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = ''admin''))',
        t || '_admin_select', t
      );
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = t AND policyname = t || '_admin_insert'
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = ''admin''))',
        t || '_admin_insert', t
      );
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = t AND policyname = t || '_admin_update'
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = ''admin'')) WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = ''admin''))',
        t || '_admin_update', t
      );
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = t AND policyname = t || '_admin_delete'
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = ''admin''))',
        t || '_admin_delete', t
      );
    END IF;
  END LOOP;
END $$;

-- Site Settings: public read (CMS & maintenance status), admin-only write
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.site_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.site_settings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.site_settings TO authenticated;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'site_settings' AND policyname = 'site_settings_public_select'
  ) THEN
    CREATE POLICY site_settings_public_select ON public.site_settings
      FOR SELECT TO anon, authenticated
      USING (id = 'default');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'site_settings' AND policyname = 'site_settings_admin_insert'
  ) THEN
    CREATE POLICY site_settings_admin_insert ON public.site_settings
      FOR INSERT TO authenticated
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = auth.uid() AND p.role = 'admin'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'site_settings' AND policyname = 'site_settings_admin_update'
  ) THEN
    CREATE POLICY site_settings_admin_update ON public.site_settings
      FOR UPDATE TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = auth.uid() AND p.role = 'admin'
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = auth.uid() AND p.role = 'admin'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'site_settings' AND policyname = 'site_settings_admin_delete'
  ) THEN
    CREATE POLICY site_settings_admin_delete ON public.site_settings
      FOR DELETE TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = auth.uid() AND p.role = 'admin'
        )
      );
  END IF;
END $$;
