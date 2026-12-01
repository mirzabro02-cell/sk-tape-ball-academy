-- =============================================================================
-- SK TAPE BALL ACADEMY — MODERATED REVIEWS TABLE, RLS & PUBLIC READ RPC
-- (UNEXECUTED — FOR REVIEW ONLY)
-- =============================================================================
-- Purpose : 1. Create public.reviews for moderated visitor/player/guardian reviews.
--           2. Restrict anonymous visitors to INSERT valid pending reviews only
--              (no SELECT, UPDATE, or DELETE access on public.reviews).
--           3. Restrict SELECT, UPDATE, and DELETE on public.reviews strictly to
--              authenticated users whose matching public.profiles row has
--              role = 'admin'.
--           4. Provide public.get_approved_reviews() SECURITY DEFINER RPC so
--              public pages read ONLY status = 'approved' reviews without
--              exposing pending or rejected submissions via open SELECT policies.
-- Safety  : - Does NOT execute automatically, touch existing tables/policies,
--             insert sample/fake rows, or delete any existing data.
--           - Does NOT depend on unverified helper functions such as
--             public.is_academy_admin().
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Optional read-only preflight check (verify no conflicting table exists)
-- -----------------------------------------------------------------------------
SELECT table_schema, table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('reviews', 'testimonials', 'profiles')
ORDER BY table_name;

-- -----------------------------------------------------------------------------
-- 2. Table: public.reviews
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reviewer_name TEXT NOT NULL CHECK (char_length(btrim(reviewer_name)) BETWEEN 2 AND 80),
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review_text TEXT NOT NULL CHECK (char_length(btrim(review_text)) BETWEEN 10 AND 1000),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  moderated_at TIMESTAMPTZ,
  moderated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS reviews_status_created_at_idx
  ON public.reviews (status, created_at DESC);

-- -----------------------------------------------------------------------------
-- 3. Least-privilege grants & Row Level Security
-- -----------------------------------------------------------------------------
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.reviews FROM PUBLIC, anon, authenticated;
GRANT INSERT ON TABLE public.reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.reviews TO authenticated;

DO $$
BEGIN
  -- Public visitors (anon or authenticated): INSERT valid pending reviews only.
  -- Note: anon has NO SELECT/UPDATE/DELETE grants or policies.
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_policies
    WHERE schemaname = 'public' AND tablename = 'reviews' AND policyname = 'reviews_public_insert_pending'
  ) THEN
    CREATE POLICY reviews_public_insert_pending
      ON public.reviews
      FOR INSERT
      TO anon, authenticated
      WITH CHECK (
        status = 'pending'
        AND char_length(btrim(COALESCE(reviewer_name, ''))) BETWEEN 2 AND 80
        AND rating BETWEEN 1 AND 5
        AND char_length(btrim(COALESCE(review_text, ''))) BETWEEN 10 AND 1000
        AND moderated_at IS NULL
        AND moderated_by IS NULL
      );
  END IF;

  -- Verified admins only: SELECT all reviews (pending, approved, rejected)
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_policies
    WHERE schemaname = 'public' AND tablename = 'reviews' AND policyname = 'reviews_admin_select'
  ) THEN
    CREATE POLICY reviews_admin_select
      ON public.reviews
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
  END IF;

  -- Verified admins only: UPDATE moderation status & metadata
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_policies
    WHERE schemaname = 'public' AND tablename = 'reviews' AND policyname = 'reviews_admin_update'
  ) THEN
    CREATE POLICY reviews_admin_update
      ON public.reviews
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
        AND status IN ('pending', 'approved', 'rejected')
      );
  END IF;

  -- Verified admins only: DELETE reviews
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_policies
    WHERE schemaname = 'public' AND tablename = 'reviews' AND policyname = 'reviews_admin_delete'
  ) THEN
    CREATE POLICY reviews_admin_delete
      ON public.reviews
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
END $$;

-- -----------------------------------------------------------------------------
-- 4. Public read RPC: returns ONLY approved reviews (never pending or rejected)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_approved_reviews()
RETURNS TABLE (
  id UUID,
  reviewer_name TEXT,
  rating SMALLINT,
  review_text TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    r.id,
    r.reviewer_name,
    r.rating,
    r.review_text,
    r.created_at
  FROM public.reviews r
  WHERE r.status = 'approved'
  ORDER BY r.created_at DESC
  LIMIT 50;
$$;

REVOKE ALL ON FUNCTION public.get_approved_reviews() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_approved_reviews() TO anon, authenticated;
