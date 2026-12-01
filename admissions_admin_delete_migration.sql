-- =============================================================================
-- SK TAPE BALL ACADEMY — ADMISSIONS ADMIN-ONLY DELETE PERMISSION & RLS MIGRATION
-- (UNEXECUTED — FOR REVIEW ONLY; DO NOT EXECUTE AUTOMATICALLY)
-- =============================================================================
-- Why needed:
--   admissions_rls_insert_policy_migration.sql revoked DELETE from
--   authenticated and granted only SELECT, UPDATE on public.admissions with
--   policies admissions_admin_select and admissions_admin_update (no FOR DELETE
--   policy or DELETE privilege).
--
-- Scope & Safety:
--   - Grants DELETE on public.admissions to authenticated (RLS enforces admin
--     role via public.profiles where id = auth.uid() AND role = 'admin').
--   - Preserves anon INSERT-only privileges and all existing policies/rows.
--   - Does NOT add ON DELETE CASCADE or modify students, payments, or reviews.
-- =============================================================================

-- 0. Optional read-only inspection queries (run separately BEFORE applying):
--    SELECT grantee, privilege_type
--    FROM information_schema.role_table_grants
--    WHERE table_schema = 'public' AND table_name = 'admissions'
--    ORDER BY grantee, privilege_type;
--
--    SELECT policyname, cmd, roles, qual, with_check
--    FROM pg_catalog.pg_policies
--    WHERE schemaname = 'public' AND tablename = 'admissions'
--    ORDER BY policyname;
--
--    -- Confirm no referencing foreign keys with CASCADE exist against public.admissions:
--    SELECT conrelid::pg_catalog.regclass AS referencing_table,
--           conname AS constraint_name,
--           confdeltype AS on_delete_action
--    FROM pg_catalog.pg_constraint
--    WHERE contype = 'f'
--      AND confrelid = 'public.admissions'::pg_catalog.regclass;

ALTER TABLE public.admissions ENABLE ROW LEVEL SECURITY;

GRANT DELETE ON TABLE public.admissions TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'admissions'
      AND policyname = 'admissions_admin_delete'
  ) THEN
    CREATE POLICY admissions_admin_delete
      ON public.admissions
      FOR DELETE
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.profiles p
          WHERE p.id = auth.uid()
            AND p.role = 'admin'
        )
      );
  END IF;
END;
$$;
