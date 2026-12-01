-- =============================================================================
-- SK TAPE BALL ACADEMY — MINIMAL PUBLIC.ADMISSIONS SCHEMA UPDATE (UNEXECUTED)
-- =============================================================================
-- Purpose : Add only the columns sent by the /register admissions form that
--           are currently missing from public.admissions.
-- Safety  : Preserves all existing rows, columns, constraints, and RLS policies.
--           No unrelated tables, policies, RPCs, or storage changes included.
-- Status  : Prepared for manual review and execution in Supabase SQL Editor.
-- =============================================================================

ALTER TABLE public.admissions
  ADD COLUMN IF NOT EXISTS age INTEGER,
  ADD COLUMN IF NOT EXISTS is_minor BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS gender TEXT,
  ADD COLUMN IF NOT EXISTS city_area TEXT,
  ADD COLUMN IF NOT EXISTS student_phone TEXT,
  ADD COLUMN IF NOT EXISTS student_email TEXT,
  ADD COLUMN IF NOT EXISTS relationship TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_number TEXT,
  ADD COLUMN IF NOT EXISTS guardian_email TEXT,
  ADD COLUMN IF NOT EXISTS requested_program TEXT,
  ADD COLUMN IF NOT EXISTS experience_level TEXT,
  ADD COLUMN IF NOT EXISTS preferred_batch TEXT,
  ADD COLUMN IF NOT EXISTS additional_message TEXT,
  ADD COLUMN IF NOT EXISTS guardian_consent BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS privacy_consent BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS photography_consent BOOLEAN DEFAULT FALSE;
