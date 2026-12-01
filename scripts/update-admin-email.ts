import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

if (typeof window !== 'undefined') {
  throw new Error('scripts/update-admin-email.ts is server-only and cannot run in a browser.');
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

// Load variables strictly from local .env.local (never from VITE_-prefixed client vars).
dotenv.config({ path: path.join(projectRoot, '.env.local'), quiet: true });

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PLACEHOLDER_PATTERNS = [
  'your-project',
  'your-service-role',
  'your_service_role',
  'service-role-key',
  'example.supabase.co',
  'replace-me',
  'changeme',
];

function isPlaceholder(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return PLACEHOLDER_PATTERNS.some((pattern) => normalized.includes(pattern));
}

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  if (isPlaceholder(value)) {
    throw new Error(`Environment variable ${name} still contains placeholder text.`);
  }
  return value;
}

function normalizeSupabaseUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('SUPABASE_URL is not a valid URL.');
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('SUPABASE_URL must use http: or https:.');
  }

  if (
    parsed.hostname === 'supabase.com' ||
    parsed.hostname.endsWith('.supabase.com')
  ) {
    throw new Error(
      'SUPABASE_URL must be your Project API URL (https://<project-ref>.supabase.co), not the supabase.com dashboard URL.',
    );
  }

  return parsed.origin;
}

async function main(): Promise<void> {
  const rawSupabaseUrl = requireEnv('SUPABASE_URL');
  const serviceRoleKey = requireEnv('SUPABASE_SERVICE_ROLE_KEY');
  const adminUserId = requireEnv('SUPABASE_ADMIN_USER_ID');
  const newAdminEmail = requireEnv('NEW_ADMIN_EMAIL').toLowerCase();

  const supabaseUrl = normalizeSupabaseUrl(rawSupabaseUrl);

  if (!UUID_PATTERN.test(adminUserId)) {
    throw new Error('SUPABASE_ADMIN_USER_ID must be a valid UUID.');
  }

  if (!EMAIL_PATTERN.test(newAdminEmail)) {
    throw new Error('NEW_ADMIN_EMAIL must be a valid email address.');
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });

  const { data: existingData, error: lookupError } =
    await supabaseAdmin.auth.admin.getUserById(adminUserId);

  if (lookupError || !existingData?.user) {
    throw new Error(
      `Could not find existing Supabase Auth user for SUPABASE_ADMIN_USER_ID (${lookupError?.message || 'user not found'}).`,
    );
  }

  const currentEmail = existingData.user.email?.trim().toLowerCase() ?? null;
  if (currentEmail === newAdminEmail) {
    console.log(
      `Admin account (${existingData.user.id}) already uses login email ${newAdminEmail}. No changes made.`,
    );
    return;
  }

  const { data: updatedData, error: updateError } =
    await supabaseAdmin.auth.admin.updateUserById(adminUserId, {
      email: newAdminEmail,
      email_confirm: true,
    });

  if (updateError || !updatedData?.user) {
    throw new Error(
      `Failed to update admin login email: ${updateError?.message || 'unknown Supabase Auth error'}.`,
    );
  }

  if (updatedData.user.id !== adminUserId) {
    throw new Error('Unexpected mismatch: returned user ID does not match SUPABASE_ADMIN_USER_ID.');
  }

  console.log(
    `Updated Supabase Auth login email for user ${updatedData.user.id} to ${updatedData.user.email ?? newAdminEmail}.`,
  );
  console.log(
    'User ID was preserved, and public.profiles, admin role, database policies, and other data were not modified.',
  );
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : 'Unexpected error while updating admin email.';
  console.error(`[update-admin-email] ${message}`);
  process.exitCode = 1;
});
