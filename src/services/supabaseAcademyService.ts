import {
  initSupabaseClient,
  isSupabaseConfigured,
  rawSupabase,
} from '@/src/services/supabaseClient';
import type {
  AdminApplication,
  AdminBatch,
  AdminFeePackage,
  AdminFeeRecord,
  AdminMatch,
  AdminModeratedReview,
  AdminPaymentHistoryItem,
  AdminStudent,
  AdmissionDecisionStatus,
  FeePackageStatus,
  FeePaymentStatus,
  MatchRecordStatus,
  PublicApprovedReview,
  ReviewModerationStatus,
  StudentStatus,
} from '@/src/types/admin';
import { normalizeImageTransform, type ImageTransformConfig } from '@/src/types/media';
import { containsUnsafeHtml } from '@/src/utils/validation';

/**
 * Verified Core Supabase Repository
 *
 * Maps against:
 *   - public.profiles (id, role, full_name)
 *   - public.students (id, full_name, guardian_profile_id, created_at, ...)
 *   - public.admissions (id, reference_code, status, created_at, ...)
 *
 * Admissions status mapping matches the verified live check constraint:
 *   - admissions.status: 'pending' | 'approved' | 'rejected'
 */

export type DbAdmissionStatus = 'pending' | 'approved' | 'rejected';

export interface RegistrationSubmitInput {
  studentName: string;
  dateOfBirth: string;
  age: number;
  isMinor: boolean;
  gender: string;
  cityArea: string;
  studentPhone: string;
  studentEmail: string;
  guardianName: string;
  relationship: string;
  guardianPhone: string;
  whatsappNumber: string;
  guardianEmail: string;
  cnic: string;
  requestedProgram: string;
  previousExperience: string;
  preferredBatch: string;
  additionalMessage: string;
  guardianConsent: boolean;
  privacyConsent: boolean;
  photographyConsent: boolean;
}

export interface RepositoryActionResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
  schemaMissingHint?: boolean;
  permissionDenied?: boolean;
  suggestedSql?: string;
  localOnly?: boolean;
}

export function mapDbAdmissionStatusToUi(raw: string | null | undefined): AdmissionDecisionStatus {
  switch ((raw ?? '').toLowerCase()) {
    case 'accepted':
    case 'approved':
      return 'Approved';
    case 'rejected':
      return 'Rejected';
    case 'waitlisted':
    case 'pending':
    default:
      return 'Pending';
  }
}

export function mapUiAdmissionStatusToDb(status: AdmissionDecisionStatus): DbAdmissionStatus {
  switch (status) {
    case 'Approved':
      return 'approved';
    case 'Rejected':
      return 'rejected';
    case 'Pending':
    default:
      return 'pending';
  }
}

function formatReadableDate(iso: unknown): string {
  if (typeof iso !== 'string' || !iso) return 'Recorded';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function isSchemaColumnOrTableError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('does not exist') ||
    lower.includes('could not find') ||
    lower.includes('schema cache') ||
    lower.includes('pgrst204') ||
    lower.includes('pgrst205')
  );
}

function isPermissionOrRlsError(
  error: { code?: string | null; message?: string | null } | null | undefined,
): boolean {
  if (!error) return false;
  const code = (error.code ?? '').toUpperCase();
  const msg = (error.message ?? '').toLowerCase();
  return (
    code === '42501' ||
    code === 'PGRST301' ||
    msg.includes('permission denied') ||
    msg.includes('row-level security') ||
    msg.includes('violates row-level security') ||
    msg.includes('insufficient_privilege')
  );
}

function getMinimumFeeRecordDeleteSql(tableMissing: boolean): string {
  if (tableMissing) {
    return [
      'CREATE TABLE IF NOT EXISTS public.fee_records (',
      '  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),',
      '  invoice_code TEXT,',
      '  student_name TEXT NOT NULL,',
      '  program TEXT,',
      '  package_name TEXT,',
      '  amount_label TEXT,',
      '  due_date_label TEXT,',
      "  status TEXT CHECK (status IS NULL OR status IN ('Paid', 'Pending', 'Overdue')),",
      '  last_payment_note TEXT,',
      '  created_at TIMESTAMPTZ',
      ');',
      '',
      'ALTER TABLE public.fee_records ENABLE ROW LEVEL SECURITY;',
      'REVOKE ALL ON TABLE public.fee_records FROM PUBLIC, anon, authenticated;',
      'GRANT SELECT, DELETE ON TABLE public.fee_records TO authenticated;',
      '',
      'CREATE POLICY fee_records_admin_select ON public.fee_records',
      '  FOR SELECT TO authenticated',
      "  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));",
      '',
      'CREATE POLICY fee_records_admin_delete ON public.fee_records',
      '  FOR DELETE TO authenticated',
      "  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));",
    ].join('\n');
  }

  return [
    'ALTER TABLE public.fee_records ENABLE ROW LEVEL SECURITY;',
    'GRANT SELECT, DELETE ON TABLE public.fee_records TO authenticated;',
    '',
    'DO $$',
    'BEGIN',
    '  IF NOT EXISTS (',
    '    SELECT 1 FROM pg_catalog.pg_policies',
    "    WHERE schemaname = 'public' AND tablename = 'fee_records' AND policyname = 'fee_records_admin_select'",
    '  ) THEN',
    '    CREATE POLICY fee_records_admin_select ON public.fee_records',
    '      FOR SELECT TO authenticated',
    "      USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));",
    '  END IF;',
    '',
    '  IF NOT EXISTS (',
    '    SELECT 1 FROM pg_catalog.pg_policies',
    "    WHERE schemaname = 'public' AND tablename = 'fee_records' AND policyname = 'fee_records_admin_delete'",
    '  ) THEN',
    '    CREATE POLICY fee_records_admin_delete ON public.fee_records',
    '      FOR DELETE TO authenticated',
    "      USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));",
    '  END IF;',
    'END $$;',
  ].join('\n');
}

function getMinimumPaymentClearSql(tableMissing: boolean): string {
  if (tableMissing) {
    return [
      'CREATE TABLE IF NOT EXISTS public.payments (',
      '  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),',
      '  invoice_code TEXT,',
      '  student_name TEXT NOT NULL,',
      '  amount_label TEXT,',
      '  method_label TEXT,',
      '  recorded_at TIMESTAMPTZ,',
      '  notes TEXT',
      ');',
      '',
      'ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;',
      'REVOKE ALL ON TABLE public.payments FROM PUBLIC, anon, authenticated;',
      'GRANT SELECT, DELETE ON TABLE public.payments TO authenticated;',
      '',
      'CREATE POLICY payments_admin_select ON public.payments',
      '  FOR SELECT TO authenticated',
      "  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));",
      '',
      'CREATE POLICY payments_admin_delete ON public.payments',
      '  FOR DELETE TO authenticated',
      "  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));",
    ].join('\n');
  }

  return [
    'ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;',
    'GRANT SELECT, DELETE ON TABLE public.payments TO authenticated;',
    '',
    'DO $$',
    'BEGIN',
    '  IF NOT EXISTS (',
    '    SELECT 1 FROM pg_catalog.pg_policies',
    "    WHERE schemaname = 'public' AND tablename = 'payments' AND policyname = 'payments_admin_select'",
    '  ) THEN',
    '    CREATE POLICY payments_admin_select ON public.payments',
    '      FOR SELECT TO authenticated',
    "      USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));",
    '  END IF;',
    '',
    '  IF NOT EXISTS (',
    '    SELECT 1 FROM pg_catalog.pg_policies',
    "    WHERE schemaname = 'public' AND tablename = 'payments' AND policyname = 'payments_admin_delete'",
    '  ) THEN',
    '    CREATE POLICY payments_admin_delete ON public.payments',
    '      FOR DELETE TO authenticated',
    "      USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));",
    '  END IF;',
    'END $$;',
  ].join('\n');
}

function getMinimumSiteSettingsWriteSql(tableMissing: boolean): string {
  if (tableMissing) {
    return [
      'CREATE TABLE IF NOT EXISTS public.site_settings (',
      "  id TEXT PRIMARY KEY DEFAULT 'default',",
      "  settings JSONB NOT NULL DEFAULT '{}'::jsonb,",
      '  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()',
      ');',
      '',
      'ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;',
      'GRANT SELECT, INSERT, UPDATE ON TABLE public.site_settings TO authenticated;',
      '',
      'CREATE POLICY site_settings_admin_write ON public.site_settings',
      '  FOR ALL TO authenticated',
      "  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))",
      "  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));",
    ].join('\n');
  }

  return [
    'ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;',
    'GRANT SELECT, INSERT, UPDATE ON TABLE public.site_settings TO authenticated;',
    '',
    'DO $$',
    'BEGIN',
    '  IF NOT EXISTS (',
    '    SELECT 1 FROM pg_catalog.pg_policies',
    "    WHERE schemaname = 'public' AND tablename = 'site_settings' AND policyname = 'site_settings_admin_write'",
    '  ) THEN',
    '    CREATE POLICY site_settings_admin_write ON public.site_settings',
    '      FOR ALL TO authenticated',
    "      USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))",
    "      WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));",
    '  END IF;',
    'END $$;',
  ].join('\n');
}

function getMinimumAdminProfileSql(userId: string): string {
  return [
    `-- Grant admin role in public.profiles for verified user ${userId}`,
    `INSERT INTO public.profiles (id, role)`,
    `VALUES ('${userId}', 'admin')`,
    `ON CONFLICT (id) DO UPDATE SET role = 'admin';`,
  ].join('\n');
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string | null | undefined): boolean {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

function normalizeNullableUuid(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return UUID_REGEX.test(trimmed) ? trimmed : null;
}

function normalizeTimeForDb(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(trimmed);
  if (!match) return null;
  return `${match[1]}:${match[2]}:${match[3] ?? '00'}`;
}

function toTimeInputValue(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  const match = /^([01]\d|2[0-3]):([0-5]\d)/.exec(trimmed);
  return match ? `${match[1]}:${match[2]}` : '';
}

function formatReadableTime(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatBatchTimeRange(
  startTime: string | null | undefined,
  endTime: string | null | undefined,
): string {
  const start = toTimeInputValue(startTime);
  const end = toTimeInputValue(endTime);
  if (start && end) {
    return `${formatReadableTime(start)} – ${formatReadableTime(end)}`;
  }
  if (start) return `Starts ${formatReadableTime(start)}`;
  if (end) return `Ends ${formatReadableTime(end)}`;
  return '';
}

function mapBatchRow(row: Record<string, unknown>, index: number): AdminBatch {
  const rawId = typeof row.id === 'string' ? row.id.trim() : '';
  const isActive = typeof row.is_active === 'boolean' ? row.is_active : true;
  const startTime = toTimeInputValue(row.start_time);
  const endTime = toTimeInputValue(row.end_time);
  const formattedRange = formatBatchTimeRange(startTime, endTime);

  const batchName =
    typeof row.batch_name === 'string' && row.batch_name.trim().length > 0
      ? row.batch_name.trim()
      : typeof row.name === 'string' && row.name.trim().length > 0
        ? row.name.trim()
        : 'Unnamed Batch';

  return {
    id: rawId || `batch-row-${index}`,
    name: batchName,
    programId: normalizeNullableUuid(typeof row.program_id === 'string' ? row.program_id : null) ?? '',
    programTitle: '',
    coachId: normalizeNullableUuid(typeof row.coach_id === 'string' ? row.coach_id : null) ?? '',
    coachName: '',
    capacity:
      typeof row.capacity === 'number' && Number.isFinite(row.capacity)
        ? Math.max(1, row.capacity)
        : 15,
    assignedStudentIds: [],
    startTime,
    endTime,
    timingPlaceholder: formattedRange || 'Schedule to be set',
    status: isActive ? 'Open' : 'Archived',
    isActive,
    isDatabaseBacked: UUID_REGEX.test(rawId),
  };
}

function formatOptionalDate(iso: unknown): string {
  if (typeof iso !== 'string' || !iso.trim()) return '';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function mapFeePackageRow(row: Record<string, unknown>, index: number): AdminFeePackage {
  const rawStatus = typeof row.status === 'string' ? row.status.trim() : '';
  const status: FeePackageStatus | null =
    rawStatus === 'Active' || rawStatus === 'Draft' ? rawStatus : null;
  const rawName = typeof row.name === 'string' ? row.name.trim() : '';
  const rawCreated = row.created_at ?? row.createdAt ?? row.createdLabel ?? row.created_label;
  return {
    id: String(row.id ?? `pkg-${index}`),
    name: rawName || 'To be confirmed',
    programScope:
      typeof row.program_scope === 'string'
        ? row.program_scope
        : typeof row.programScope === 'string'
          ? row.programScope
          : '',
    billingCycle:
      typeof row.billing_cycle === 'string'
        ? row.billing_cycle
        : typeof row.billingCycle === 'string'
          ? row.billingCycle
          : '',
    amountPlaceholder:
      typeof row.amount_label === 'string'
        ? row.amount_label
        : typeof row.amount_placeholder === 'string'
          ? row.amount_placeholder
          : '',
    status,
    createdLabel: formatOptionalDate(rawCreated),
  };
}

function mapFeeRecordRow(row: Record<string, unknown>, index: number): AdminFeeRecord {
  const rawStatus = typeof row.status === 'string' ? row.status.trim() : '';
  const validStatuses: FeePaymentStatus[] = ['Paid', 'Pending', 'Overdue'];
  const status: FeePaymentStatus | null = validStatuses.includes(rawStatus as FeePaymentStatus)
    ? (rawStatus as FeePaymentStatus)
    : null;
  const rawStudentName = typeof row.student_name === 'string' ? row.student_name.trim() : '';
  const rawCreated = row.created_at ?? row.createdAt ?? row.createdLabel ?? row.created_label;

  return {
    id: String(row.id ?? `fee-${index}`),
    invoiceCode: typeof row.invoice_code === 'string' ? row.invoice_code : '',
    studentName: rawStudentName || 'To be confirmed',
    program: typeof row.program === 'string' ? row.program : '',
    packageName: typeof row.package_name === 'string' ? row.package_name : '',
    amountPlaceholder:
      typeof row.amount_label === 'string'
        ? row.amount_label
        : typeof row.amount_placeholder === 'string'
          ? row.amount_placeholder
          : '',
    dueDateLabel: typeof row.due_date_label === 'string' ? row.due_date_label : '',
    status,
    lastPaymentNote: typeof row.last_payment_note === 'string' ? row.last_payment_note : '',
    createdLabel: formatOptionalDate(rawCreated),
  };
}

function mapPaymentRow(row: Record<string, unknown>, index: number): AdminPaymentHistoryItem {
  const rawStudentName = typeof row.student_name === 'string' ? row.student_name.trim() : '';
  return {
    id: String(row.id ?? `pay-${index}`),
    invoiceCode: typeof row.invoice_code === 'string' ? row.invoice_code : '',
    studentName: rawStudentName || 'To be confirmed',
    amountPlaceholder: typeof row.amount_label === 'string' ? row.amount_label : '',
    methodPlaceholder: typeof row.method_label === 'string' ? row.method_label : '',
    recordedLabel: formatOptionalDate(row.recorded_at),
    notes: typeof row.notes === 'string' ? row.notes : '',
  };
}

function mapMatchRow(row: Record<string, unknown>, index: number): AdminMatch {
  const validStatuses: MatchRecordStatus[] = ['Upcoming', 'Completed', 'Postponed'];
  const rawStatus = String(row.status ?? 'Upcoming');
  const status: MatchRecordStatus = validStatuses.includes(rawStatus as MatchRecordStatus)
    ? (rawStatus as MatchRecordStatus)
    : 'Upcoming';

  const validTypes: AdminMatch['matchType'][] = [
    'Practice Match',
    'Inter-Batch Challenge',
    'Night Tape Ball Event',
  ];
  const rawType = String(row.match_type ?? 'Night Tape Ball Event');
  const matchType: AdminMatch['matchType'] = validTypes.includes(rawType as AdminMatch['matchType'])
    ? (rawType as AdminMatch['matchType'])
    : 'Night Tape Ball Event';

  const imageUrl =
    typeof row.image_url === 'string' && row.image_url.trim().length > 0
      ? row.image_url.trim()
      : undefined;

  const rawTransform =
    row.image_transform && typeof row.image_transform === 'object'
      ? normalizeImageTransform(row.image_transform as Partial<ImageTransformConfig>)
      : undefined;

  return {
    id: String(row.id ?? `match-${index}`),
    title: String(row.title ?? 'Academy Match'),
    matchType,
    academyTeam: String(row.academy_team ?? 'SK Tape Ball Academy'),
    opponentTeam: String(row.opponent_team ?? ''),
    datePlaceholder: String(row.event_date ?? row.date_placeholder ?? ''),
    locationPlaceholder: String(row.location_label ?? row.location_placeholder ?? ''),
    status,
    academyScore: String(row.academy_score ?? ''),
    opponentScore: String(row.opponent_score ?? ''),
    resultSummary: String(row.result_summary ?? ''),
    imagePath: imageUrl,
    imageTransform: imageUrl ? rawTransform : undefined,
    published: typeof row.published === 'boolean' ? row.published : true,
  };
}

function mapStudentRow(row: Record<string, unknown>, index: number): AdminStudent {
  const rawStatus = String(row.status ?? 'Active');
  const validStatuses: StudentStatus[] = ['Active', 'Inactive', 'On Hold'];
  const status: StudentStatus = validStatuses.includes(rawStatus as StudentStatus)
    ? (rawStatus as StudentStatus)
    : 'Active';

  return {
    id: String(row.id ?? `stu-${index}`),
    studentCode: String(row.student_code ?? `SK-${String(index + 1).padStart(4, '0')}`),
    fullName: String(row.full_name ?? 'Unnamed Student'),
    ageGroup: String(row.age_group ?? 'Youth Division'),
    contactPlaceholder: String(row.contact ?? row.contact_phone ?? ''),
    guardianName: String(row.guardian_name ?? 'On File'),
    program: String(row.program ?? 'General Training'),
    batchId: normalizeNullableUuid(typeof row.batch_id === 'string' ? row.batch_id : null) ?? '',
    batchName:
      typeof row.batch_name === 'string' && row.batch_name.trim().length > 0
        ? row.batch_name
        : 'Unassigned',
    status,
    joinedLabel: formatReadableDate(row.created_at),
    attendanceRate:
      typeof row.attendance_rate === 'number' && Number.isFinite(row.attendance_rate)
        ? row.attendance_rate
        : 100,
    notes: String(row.notes ?? ''),
  };
}

function mapAdmissionRow(row: Record<string, unknown>, index: number): AdminApplication {
  const ageVal = typeof row.age === 'number' ? row.age : Number(row.age ?? 0) || 0;
  return {
    id: String(row.id ?? `app-${index}`),
    referencePlaceholder:
      typeof row.reference_code === 'string' ? row.reference_code.trim() : '',
    cnicMasked:
      typeof row.cnic_masked === 'string' && row.cnic_masked.trim().length > 0
        ? row.cnic_masked.trim()
        : undefined,
    applicantName: String(row.applicant_name ?? row.student_name ?? row.full_name ?? 'Applicant'),
    age: ageVal,
    isMinor: typeof row.is_minor === 'boolean' ? row.is_minor : ageVal > 0 && ageVal < 18,
    guardianName: String(row.guardian_name ?? 'Recorded on file'),
    contactPlaceholder: String(
      row.whatsapp_number ?? row.guardian_phone ?? row.phone ?? row.contact ?? '',
    ),
    requestedProgram: String(row.requested_program ?? row.program ?? 'Program Selected'),
    experienceLevel: String(row.experience_level ?? 'Not specified'),
    submittedLabel: formatReadableDate(row.created_at),
    status: mapDbAdmissionStatusToUi(typeof row.status === 'string' ? row.status : 'pending'),
    reviewerNotes: String(row.reviewer_notes ?? row.additional_message ?? ''),
  };
}

export async function fetchPublicSupabaseMatches(): Promise<
  RepositoryActionResult<{ matches: AdminMatch[]; matchesTableAvailable: boolean }>
> {
  if (!isSupabaseConfigured || !rawSupabase) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const { data, error } = await rawSupabase
    .from('matches')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    return {
      ok: false,
      error: error.message,
      schemaMissingHint: isSchemaColumnOrTableError(error.message),
    };
  }

  return {
    ok: true,
    data: {
      matches: (data ?? []).map((r, i) => mapMatchRow(r as Record<string, unknown>, i)),
      matchesTableAvailable: true,
    },
  };
}

export async function fetchCoreSupabaseData(): Promise<
  RepositoryActionResult<{
    students: AdminStudent[];
    applications: AdminApplication[];
    batches?: AdminBatch[];
    batchesTableAvailable: boolean;
    matches?: AdminMatch[];
    matchesTableAvailable: boolean;
    feePackages?: AdminFeePackage[];
    feeRecords?: AdminFeeRecord[];
    paymentHistory?: AdminPaymentHistoryItem[];
    feeTablesAvailable: boolean;
  }>
> {
  if (!isSupabaseConfigured || !rawSupabase) {
    return { ok: false, error: 'Supabase is not configured in this environment.' };
  }

  const [studentsRes, admissionsRes, batchesRes, matchesRes, pkgRes, feeRecRes, payRes] =
    await Promise.all([
      rawSupabase.from('students').select('*').order('created_at', { ascending: false }),
      rawSupabase.from('admissions').select('*').order('created_at', { ascending: false }),
      rawSupabase.from('batches').select('*').order('created_at', { ascending: false }),
      rawSupabase.from('matches').select('*').order('created_at', { ascending: false }),
      rawSupabase
        .from('fee_packages')
        .select('*')
        .order('created_at', { ascending: false, nullsFirst: false }),
      rawSupabase
        .from('fee_records')
        .select('*')
        .order('created_at', { ascending: false, nullsFirst: false }),
      rawSupabase
        .from('payments')
        .select('*')
        .order('recorded_at', { ascending: false, nullsFirst: false }),
    ]);

  const errors: string[] = [];
  if (studentsRes.error) errors.push(`students: ${studentsRes.error.message}`);
  if (admissionsRes.error) errors.push(`admissions: ${admissionsRes.error.message}`);

  if (errors.length > 0) {
    const joined = errors.join(' | ');
    return {
      ok: false,
      error: joined,
      schemaMissingHint: isSchemaColumnOrTableError(joined),
    };
  }

  const batchesTableAvailable = !batchesRes.error;
  const matchesTableAvailable = !matchesRes.error;
  const feeTablesAvailable = !pkgRes.error && !feeRecRes.error && !payRes.error;

  return {
    ok: true,
    data: {
      students: (studentsRes.data ?? []).map((r, i) =>
        mapStudentRow(r as Record<string, unknown>, i),
      ),
      applications: (admissionsRes.data ?? []).map((r, i) =>
        mapAdmissionRow(r as Record<string, unknown>, i),
      ),
      batches: batchesTableAvailable
        ? (batchesRes.data ?? []).map((r, i) => mapBatchRow(r as Record<string, unknown>, i))
        : undefined,
      batchesTableAvailable,
      matches: matchesTableAvailable
        ? (matchesRes.data ?? []).map((r, i) => mapMatchRow(r as Record<string, unknown>, i))
        : undefined,
      matchesTableAvailable,
      feePackages: !pkgRes.error
        ? (pkgRes.data ?? []).map((r, i) => mapFeePackageRow(r as Record<string, unknown>, i))
        : undefined,
      feeRecords: !feeRecRes.error
        ? (feeRecRes.data ?? []).map((r, i) => mapFeeRecordRow(r as Record<string, unknown>, i))
        : undefined,
      paymentHistory: !payRes.error
        ? (payRes.data ?? []).map((r, i) => mapPaymentRow(r as Record<string, unknown>, i))
        : undefined,
      feeTablesAvailable,
    },
  };
}

function isMissingRpcError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const code = (error.code ?? '').toUpperCase();
  const msg = (error.message ?? '').toLowerCase();
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    msg.includes('could not find the function') ||
    (msg.includes('function') && msg.includes('does not exist'))
  );
}

export async function insertSupabaseAdmission(
  input: RegistrationSubmitInput,
): Promise<RepositoryActionResult<{ application: AdminApplication; trackingCode: string }>> {
  if (!isSupabaseConfigured) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  try {
    const response = await fetch('/api/admissions/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });

    const data = (await response.json().catch(() => null)) as {
      ok?: boolean;
      trackingCode?: string;
      status?: string;
      createdAt?: string;
      error?: string;
      schemaMissingHint?: boolean;
    } | null;

    if (!response.ok || !data?.ok || !data.trackingCode) {
      return {
        ok: false,
        error:
          data?.error ||
          (!response.ok
            ? `Unable to submit admission application right now (HTTP ${response.status}).`
            : 'Unable to submit admission application right now.'),
        schemaMissingHint: Boolean(data?.schemaMissingHint),
      };
    }

    return {
      ok: true,
      data: {
        trackingCode: data.trackingCode,
        application: mapAdmissionRow(
          {
            status: data.status ?? 'pending',
            created_at: data.createdAt ?? new Date().toISOString(),
            applicant_name: input.studentName,
            requested_program: input.requestedProgram,
            age: input.age,
            is_minor: input.isMinor,
            guardian_name: input.guardianName,
            whatsapp_number: input.whatsappNumber,
            guardian_phone: input.guardianPhone,
            experience_level: input.previousExperience,
            additional_message: input.additionalMessage || null,
          },
          0,
        ),
      },
    };
  } catch {
    return {
      ok: false,
      error: 'Network error while submitting admission application. Please try again.',
    };
  }
}

export async function lookupSupabaseApplicationStatus(
  cnic: string,
  trackingCode: string,
): Promise<RepositoryActionResult<AdminApplication | null>> {
  if (!isSupabaseConfigured) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const normalizedCnic = cnic.replace(/\D/g, '');
  const normalizedCode = trackingCode.trim().toUpperCase();
  if (!/^\d{13}$/.test(normalizedCnic) || !/^[A-Z][0-9][A-Z][0-9]$/.test(normalizedCode)) {
    return {
      ok: false,
      error: 'Please enter a valid 13-digit CNIC and 4-character tracking code (e.g., A7K3).',
    };
  }

  try {
    const response = await fetch('/api/admissions/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cnic: normalizedCnic,
        trackingCode: normalizedCode,
      }),
    });

    const data = (await response.json().catch(() => null)) as {
      ok?: boolean;
      found?: boolean;
      status?: string;
      createdAt?: string | null;
      error?: string;
      schemaMissingHint?: boolean;
    } | null;

    if (!response.ok || !data?.ok) {
      return {
        ok: false,
        error:
          data?.error ||
          (!response.ok
            ? `Unable to verify application status right now (HTTP ${response.status}).`
            : 'Unable to verify application status right now.'),
        schemaMissingHint: Boolean(data?.schemaMissingHint),
      };
    }

    if (!data.found || !data.status) {
      return { ok: true, data: null };
    }

    return {
      ok: true,
      data: {
        id: '',
        referencePlaceholder: '',
        applicantName: '',
        age: 0,
        isMinor: false,
        guardianName: '',
        contactPlaceholder: '',
        requestedProgram: '',
        experienceLevel: '',
        submittedLabel: formatReadableDate(data.createdAt ?? ''),
        status: mapDbAdmissionStatusToUi(data.status),
        reviewerNotes: '',
      },
    };
  } catch {
    return {
      ok: false,
      error: 'Network error while checking application status. Please try again.',
    };
  }
}

interface VerifiedAdminClient {
  client: NonNullable<typeof rawSupabase>;
  userId: string;
  hasSessionJwt: boolean;
  adminProfilePassed: boolean;
}

async function verifyAdminSupabaseClient(
  operation: 'select' | 'insert' | 'update' | 'delete',
): Promise<RepositoryActionResult<VerifiedAdminClient>> {
  await initSupabaseClient();

  const client = rawSupabase;
  if (!isSupabaseConfigured || !client) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const [sessionRes, userRes] = await Promise.all([
    client.auth.getSession(),
    client.auth.getUser(),
  ]);

  const session = sessionRes.data.session;
  const user = userRes.data.user;
  const hasSessionJwt = Boolean(session?.access_token);

  if (
    sessionRes.error ||
    userRes.error ||
    !user ||
    !hasSessionJwt ||
    session?.user?.id !== user.id
  ) {
    console.warn('[Supabase students auth check failed]', {
      operation,
      userId: user?.id ?? session?.user?.id ?? null,
      hasSessionJwt,
      adminProfilePassed: false,
      code: userRes.error?.code ?? sessionRes.error?.code ?? null,
    });
    return {
      ok: false,
      error:
        'Your authenticated administrator session is missing or expired. Sign in again on /sk-portal/login before managing academy records.',
      permissionDenied: true,
    };
  }

  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select('id, role')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    console.warn('[Supabase students profile check failed]', {
      operation,
      userId: user.id,
      hasSessionJwt,
      adminProfilePassed: false,
      code: profileError.code ?? null,
      details: profileError.details ?? null,
      hint: profileError.hint ?? null,
    });
    const missing = isSchemaColumnOrTableError(profileError.message);
    return {
      ok: false,
      error: `Unable to verify administrator profile in public.profiles: ${profileError.message}`,
      schemaMissingHint: missing,
      permissionDenied: isPermissionOrRlsError(profileError),
    };
  }

  if (!profile || profile.role !== 'admin') {
    console.warn('[Supabase students admin role check failed]', {
      operation,
      userId: user.id,
      hasSessionJwt,
      adminProfilePassed: false,
      hasProfileRow: Boolean(profile),
    });
    return {
      ok: false,
      error: !profile
        ? 'Administrator profile missing: no matching row was found in public.profiles for the signed-in user.'
        : 'Permission denied: your public.profiles row must have role = "admin" to perform this action.',
      permissionDenied: true,
      suggestedSql: getMinimumAdminProfileSql(user.id),
    };
  }

  return {
    ok: true,
    data: {
      client,
      userId: user.id,
      hasSessionJwt,
      adminProfilePassed: true,
    },
  };
}

function formatSanitizedStudentWriteError(
  operation: 'insert' | 'update' | 'delete',
  verified: VerifiedAdminClient,
  error: {
    code?: string | null;
    message?: string | null;
    details?: string | null;
    hint?: string | null;
  } | null,
): string {
  const baseMessage = error?.message ?? 'Failed to persist student record in Supabase.';
  const isRlsError =
    error?.code === '42501' || baseMessage.toLowerCase().includes('row-level security');

  const metaParts = [
    `operation=${operation}`,
    `userId=${verified.userId}`,
    `adminProfilePassed=${verified.adminProfilePassed}`,
    `sessionJwtAttached=${verified.hasSessionJwt}`,
    ...(error?.code ? [`code=${error.code}`] : []),
    ...(error?.details ? [`details=${error.details}`] : []),
    ...(error?.hint ? [`hint=${error.hint}`] : []),
  ];

  if (isRlsError && operation === 'insert') {
    return `${baseMessage} [${metaParts.join(', ')}] — Note: .insert().select('*') executes INSERT ... RETURNING *, which requires both an admin INSERT policy and an admin SELECT policy on public.students.`;
  }

  if (error?.code === '23503') {
    return `Selected batch could not be verified in Supabase (foreign key constraint). Save or select a database-backed batch first, or choose "Unassigned (Assign Later)". [${metaParts.join(', ')}]`;
  }

  return `${baseMessage} [${metaParts.join(', ')}]`;
}

export async function upsertSupabaseBatch(
  batch: Omit<AdminBatch, 'id' | 'isDatabaseBacked'>,
  existingId?: string,
  options?: { isDatabaseBacked?: boolean },
): Promise<RepositoryActionResult<AdminBatch>> {
  const normalizedExistingId =
    options?.isDatabaseBacked !== false ? normalizeNullableUuid(existingId) : null;
  const operation: 'insert' | 'update' = normalizedExistingId ? 'update' : 'insert';

  const authCheck = await verifyAdminSupabaseClient(operation);
  if (!authCheck.ok || !authCheck.data) {
    return {
      ok: false,
      error: authCheck.error,
      schemaMissingHint: authCheck.schemaMissingHint,
    };
  }

  const { client } = authCheck.data;
  const normalizedProgramId = normalizeNullableUuid(batch.programId);
  const normalizedCoachId = normalizeNullableUuid(batch.coachId);
  const startTime = normalizeTimeForDb(batch.startTime);
  const endTime = normalizeTimeForDb(batch.endTime);
  const isActive =
    typeof batch.isActive === 'boolean' ? batch.isActive : batch.status !== 'Archived';

  const payload = {
    batch_name: batch.name.trim(),
    program_id: normalizedProgramId,
    coach_id: normalizedCoachId,
    start_time: startTime,
    end_time: endTime,
    capacity: Math.max(1, batch.capacity || 15),
    is_active: isActive,
  };

  const res =
    operation === 'update' && normalizedExistingId
      ? await client
          .from('batches')
          .update(payload)
          .eq('id', normalizedExistingId)
          .select('*')
          .single()
      : await client.from('batches').insert(payload).select('*').single();

  if (res.error || !res.data) {
    const msg = res.error?.message ?? 'Failed to save batch in Supabase.';
    return {
      ok: false,
      error: `batches: ${msg}`,
      schemaMissingHint: isSchemaColumnOrTableError(msg),
    };
  }

  const mapped = mapBatchRow(res.data as Record<string, unknown>, 0);
  return {
    ok: true,
    data: {
      ...mapped,
      programTitle: batch.programTitle.trim() || mapped.programTitle || 'General Training',
      coachName: batch.coachName.trim() || mapped.coachName || 'To Be Assigned',
      timingPlaceholder:
        batch.timingPlaceholder.trim() || mapped.timingPlaceholder || 'Schedule to be set',
      status: mapped.isActive === false ? 'Archived' : batch.status === 'Archived' ? 'Open' : batch.status,
      assignedStudentIds: batch.assignedStudentIds ?? [],
    },
  };
}

export async function deleteSupabaseBatch(id: string): Promise<RepositoryActionResult> {
  const cleanId = normalizeNullableUuid(id);
  if (!cleanId) {
    return { ok: true };
  }

  const authCheck = await verifyAdminSupabaseClient('delete');
  if (!authCheck.ok || !authCheck.data) {
    return {
      ok: false,
      error: authCheck.error,
      schemaMissingHint: authCheck.schemaMissingHint,
    };
  }

  const { error } = await authCheck.data.client.from('batches').delete().eq('id', cleanId);
  if (error) {
    return {
      ok: false,
      error: `batches: ${error.message}`,
      schemaMissingHint: isSchemaColumnOrTableError(error.message),
    };
  }
  return { ok: true };
}

export async function upsertSupabaseMatch(
  match: Omit<AdminMatch, 'id'>,
  existingId?: string,
): Promise<RepositoryActionResult<AdminMatch> & { imageColumnMissing?: boolean }> {
  const normalizedExistingId = normalizeNullableUuid(existingId);
  const operation: 'insert' | 'update' = normalizedExistingId ? 'update' : 'insert';

  const authCheck = await verifyAdminSupabaseClient(operation);
  if (!authCheck.ok || !authCheck.data) {
    return {
      ok: false,
      error: authCheck.error,
      schemaMissingHint: authCheck.schemaMissingHint,
    };
  }

  const { client } = authCheck.data;
  const corePayload = {
    title: match.title,
    match_type: match.matchType,
    academy_team: match.academyTeam,
    opponent_team: match.opponentTeam,
    event_date: match.datePlaceholder,
    location_label: match.locationPlaceholder,
    status: match.status,
    academy_score: match.academyScore,
    opponent_score: match.opponentScore,
    result_summary: match.resultSummary,
  };

  const fullPayload = {
    ...corePayload,
    image_url: match.imagePath?.trim() || null,
    image_transform: match.imagePath?.trim()
      ? (match.imageTransform ?? { fit: 'cover', posX: 50, posY: 50, scale: 1 })
      : null,
  };

  let res =
    operation === 'update' && normalizedExistingId
      ? await client
          .from('matches')
          .update(fullPayload)
          .eq('id', normalizedExistingId)
          .select('*')
          .single()
      : await client.from('matches').insert(fullPayload).select('*').single();

  if (res.error && isSchemaColumnOrTableError(res.error.message)) {
    const errLower = res.error.message.toLowerCase();
    const isImageColumnMissing =
      errLower.includes('image_url') || errLower.includes('image_transform');
    if (isImageColumnMissing) {
      res =
        operation === 'update' && normalizedExistingId
          ? await client
              .from('matches')
              .update(corePayload)
              .eq('id', normalizedExistingId)
              .select('*')
              .single()
          : await client.from('matches').insert(corePayload).select('*').single();

      if (!res.error && res.data) {
        const mapped = mapMatchRow(res.data as Record<string, unknown>, 0);
        return {
          ok: true,
          imageColumnMissing: true,
          data: {
            ...mapped,
            imagePath: match.imagePath,
            imageTransform: match.imageTransform,
            published: match.published,
          },
        };
      }
    }
  }

  if (res.error || !res.data) {
    const msg = res.error?.message ?? 'Failed to save match in Supabase.';
    return {
      ok: false,
      error: msg,
      schemaMissingHint: isSchemaColumnOrTableError(msg),
    };
  }

  const mapped = mapMatchRow(res.data as Record<string, unknown>, 0);
  return {
    ok: true,
    data: {
      ...mapped,
      published: match.published,
    },
  };
}

export async function deleteSupabaseMatch(id: string): Promise<RepositoryActionResult> {
  const cleanId = normalizeNullableUuid(id);
  if (!cleanId) {
    return { ok: true };
  }

  const authCheck = await verifyAdminSupabaseClient('delete');
  if (!authCheck.ok || !authCheck.data) {
    return {
      ok: false,
      error: authCheck.error,
      schemaMissingHint: authCheck.schemaMissingHint,
    };
  }

  const { error } = await authCheck.data.client.from('matches').delete().eq('id', cleanId);
  if (error) {
    return {
      ok: false,
      error: error.message,
      schemaMissingHint: isSchemaColumnOrTableError(error.message),
    };
  }
  return { ok: true };
}

export async function upsertSupabaseStudent(
  student: Omit<AdminStudent, 'id' | 'joinedLabel'>,
  existingId?: string,
  options?: { batchIsDatabaseBacked?: boolean },
): Promise<RepositoryActionResult<AdminStudent>> {
  const hasExistingId = typeof existingId === 'string' && existingId.trim().length > 0;
  const normalizedExistingId = normalizeNullableUuid(existingId);
  if (hasExistingId && !normalizedExistingId) {
    return { ok: false, error: 'Invalid student record ID (expected UUID).' };
  }

  const rawBatchId = typeof student.batchId === 'string' ? student.batchId.trim() : '';
  const isNamedBatchSelected = rawBatchId.length > 0;
  const normalizedBatchId = normalizeNullableUuid(rawBatchId);

  if (isNamedBatchSelected && (!normalizedBatchId || options?.batchIsDatabaseBacked === false)) {
    return {
      ok: false,
      error: `Cannot enroll student into "${student.batchName || rawBatchId}": this batch is local/unsaved data without a saved Supabase batch UUID. Save or select a database-backed batch in Batch Management first, or choose "Unassigned (Assign Later)".`,
    };
  }

  const operation: 'insert' | 'update' = normalizedExistingId ? 'update' : 'insert';

  const authCheck = await verifyAdminSupabaseClient(operation);
  if (!authCheck.ok || !authCheck.data) {
    return {
      ok: false,
      error: authCheck.error,
      schemaMissingHint: authCheck.schemaMissingHint,
    };
  }

  const { client } = authCheck.data;

  let resolvedBatchName =
    rawBatchId.length === 0 ? 'Unassigned' : student.batchName.trim() || 'Unassigned';

  if (normalizedBatchId !== null) {
    const { data: dbBatch, error: batchLookupError } = await client
      .from('batches')
      .select('id, batch_name')
      .eq('id', normalizedBatchId)
      .maybeSingle();

    if (batchLookupError && isSchemaColumnOrTableError(batchLookupError.message)) {
      return {
        ok: false,
        error:
          'Cannot assign a named batch because public.batches is not available in Supabase yet. Save/create the public.batches table first, or choose "Unassigned (Assign Later)".',
        schemaMissingHint: true,
      };
    }

    if (!batchLookupError && !dbBatch) {
      return {
        ok: false,
        error: `Cannot enroll student into "${resolvedBatchName}": no matching batch was found in Supabase (public.batches). Save or select a database-backed batch first, or choose "Unassigned (Assign Later)".`,
      };
    }

    if (dbBatch && typeof dbBatch.batch_name === 'string' && dbBatch.batch_name.trim()) {
      resolvedBatchName = dbBatch.batch_name.trim();
    }
  }

  const payload = {
    full_name: student.fullName,
    student_code: student.studentCode,
    age_group: student.ageGroup,
    contact: student.contactPlaceholder,
    guardian_name: student.guardianName,
    program: student.program,
    batch_id: normalizedBatchId,
    batch_name: resolvedBatchName,
    status: student.status,
    attendance_rate: student.attendanceRate,
    notes: student.notes,
  };

  const query =
    operation === 'update' && normalizedExistingId
      ? client
          .from('students')
          .update(payload)
          .eq('id', normalizedExistingId)
          .select('*')
          .single()
      : client.from('students').insert(payload).select('*').single();

  const { data, error } = await query;
  if (error || !data) {
    console.error('[Supabase students write failed]', {
      operation,
      returningSelect: true,
      userId: authCheck.data.userId,
      hasSessionJwt: authCheck.data.hasSessionJwt,
      adminProfilePassed: authCheck.data.adminProfilePassed,
      batchIdIsNull: normalizedBatchId === null,
      code: error?.code ?? null,
      message: error?.message ?? 'No row returned',
      details: error?.details ?? null,
      hint: error?.hint ?? null,
    });
    const rawMsg = error?.message ?? 'Failed to persist student record in Supabase.';
    return {
      ok: false,
      error: formatSanitizedStudentWriteError(operation, authCheck.data, error),
      schemaMissingHint: isSchemaColumnOrTableError(rawMsg),
    };
  }
  return { ok: true, data: mapStudentRow(data as Record<string, unknown>, 0) };
}

export async function deleteSupabaseStudent(id: string): Promise<RepositoryActionResult> {
  const authCheck = await verifyAdminSupabaseClient('delete');
  if (!authCheck.ok || !authCheck.data) {
    return {
      ok: false,
      error: authCheck.error,
      schemaMissingHint: authCheck.schemaMissingHint,
    };
  }
  const cleanId = normalizeNullableUuid(id);
  if (!cleanId) {
    return { ok: false, error: 'Missing student ID.' };
  }
  const { error } = await authCheck.data.client.from('students').delete().eq('id', cleanId);
  if (error) {
    console.error('[Supabase students delete failed]', {
      operation: 'delete',
      userId: authCheck.data.userId,
      hasSessionJwt: authCheck.data.hasSessionJwt,
      adminProfilePassed: authCheck.data.adminProfilePassed,
      code: error.code ?? null,
      message: error.message,
      details: error.details ?? null,
      hint: error.hint ?? null,
    });
    return {
      ok: false,
      error: formatSanitizedStudentWriteError('delete', authCheck.data, error),
    };
  }
  return { ok: true };
}

export async function updateSupabaseAdmission(
  id: string,
  patch: {
    status?: AdmissionDecisionStatus;
    reviewerNotes?: string;
  },
): Promise<RepositoryActionResult<AdminApplication>> {
  if (!isSupabaseConfigured || !rawSupabase) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const cleanId = normalizeNullableUuid(id);
  if (!cleanId) {
    return { ok: false, error: 'Missing admission ID.' };
  }

  const updatePayload: Record<string, unknown> = {};
  if (patch.status !== undefined) {
    updatePayload.status = mapUiAdmissionStatusToDb(patch.status);
  }
  if (patch.reviewerNotes !== undefined) {
    updatePayload.reviewer_notes = patch.reviewerNotes;
  }

  const { data, error } = await rawSupabase
    .from('admissions')
    .update(updatePayload)
    .eq('id', cleanId)
    .select('*')
    .single();

  if (error || !data) {
    const msg = error?.message ?? 'Failed to update admission record.';
    return { ok: false, error: msg, schemaMissingHint: isSchemaColumnOrTableError(msg) };
  }
  return { ok: true, data: mapAdmissionRow(data as Record<string, unknown>, 0) };
}

export async function deleteSupabaseAdmission(id: string): Promise<RepositoryActionResult> {
  const cleanId = normalizeNullableUuid(id);
  if (!cleanId) {
    return { ok: false, error: 'Invalid admission ID (expected UUID).' };
  }

  const authCheck = await verifyAdminSupabaseClient('delete');
  if (!authCheck.ok || !authCheck.data) {
    return {
      ok: false,
      error: authCheck.error,
      schemaMissingHint: authCheck.schemaMissingHint,
      permissionDenied: authCheck.permissionDenied,
      suggestedSql: authCheck.suggestedSql,
    };
  }

  const { data, error } = await authCheck.data.client
    .from('admissions')
    .delete()
    .eq('id', cleanId)
    .select('id');

  if (error) {
    const msg = error.message ?? 'Failed to delete admission application.';
    const isFkBlocked = error.code === '23503';
    return {
      ok: false,
      error: isFkBlocked
        ? `Cannot delete this application because a related database record references it (foreign-key constraint ${error.code}). No student, payment, or other related records were deleted: ${msg}`
        : `admissions: ${msg}${error.code ? ` (code ${error.code})` : ''}`,
      schemaMissingHint: isSchemaColumnOrTableError(msg),
      permissionDenied: isPermissionOrRlsError(error),
    };
  }

  if (!data || data.length === 0) {
    return {
      ok: false,
      error:
        'admissions: Supabase confirmed 0 deleted rows. Either the application no longer exists, or admin DELETE permission / RLS policy on public.admissions blocked deletion.',
      permissionDenied: true,
    };
  }

  if (data.length !== 1) {
    return {
      ok: false,
      error: `admissions: Expected exactly 1 deleted row, got ${data.length}.`,
    };
  }

  return { ok: true };
}

export async function upsertSupabaseFeePackage(
  pkg: Omit<AdminFeePackage, 'id'>,
  existingId?: string,
): Promise<RepositoryActionResult<AdminFeePackage> & { tableMissing?: boolean }> {
  const cleanId = normalizeNullableUuid(existingId);
  const operation: 'insert' | 'update' = cleanId ? 'update' : 'insert';
  const authCheck = await verifyAdminSupabaseClient(operation);
  if (!authCheck.ok || !authCheck.data) {
    return { ok: false, error: authCheck.error, schemaMissingHint: authCheck.schemaMissingHint };
  }

  const payload = {
    name: pkg.name.trim() || 'To be confirmed',
    program_scope: pkg.programScope.trim() || null,
    billing_cycle: pkg.billingCycle.trim() || null,
    amount_label: pkg.amountPlaceholder.trim() || null,
    status: pkg.status ?? null,
  };

  const query = cleanId
    ? authCheck.data.client.from('fee_packages').update(payload).eq('id', cleanId).select('*').single()
    : authCheck.data.client
        .from('fee_packages')
        .insert({
          ...payload,
          created_at: new Date().toISOString(),
        })
        .select('*')
        .single();

  const { data, error } = await query;
  if (error || !data) {
    const msg = error?.message ?? 'Failed to save fee package in Supabase.';
    const missing = isSchemaColumnOrTableError(msg);
    return { ok: false, error: `fee_packages: ${msg}`, schemaMissingHint: missing, tableMissing: missing };
  }
  return { ok: true, data: mapFeePackageRow(data as Record<string, unknown>, 0) };
}

export async function deleteSupabaseFeePackage(
  id: string,
): Promise<RepositoryActionResult & { tableMissing?: boolean }> {
  const cleanId = normalizeNullableUuid(id);
  if (!cleanId) return { ok: true };
  const authCheck = await verifyAdminSupabaseClient('delete');
  if (!authCheck.ok || !authCheck.data) {
    return { ok: false, error: authCheck.error, schemaMissingHint: authCheck.schemaMissingHint };
  }

  const { error } = await authCheck.data.client.from('fee_packages').delete().eq('id', cleanId);
  if (error) {
    const missing = isSchemaColumnOrTableError(error.message);
    return { ok: false, error: `fee_packages: ${error.message}`, schemaMissingHint: missing, tableMissing: missing };
  }
  return { ok: true };
}

export async function upsertSupabaseFeeRecord(
  record: Omit<AdminFeeRecord, 'id'>,
  existingId?: string,
): Promise<RepositoryActionResult<AdminFeeRecord> & { tableMissing?: boolean }> {
  const cleanId = normalizeNullableUuid(existingId);
  const operation: 'insert' | 'update' = cleanId ? 'update' : 'insert';
  const authCheck = await verifyAdminSupabaseClient(operation);
  if (!authCheck.ok || !authCheck.data) {
    return { ok: false, error: authCheck.error, schemaMissingHint: authCheck.schemaMissingHint };
  }

  const sharedFields = {
    invoice_code: record.invoiceCode.trim() || null,
    program: record.program.trim() || null,
    package_name: record.packageName.trim() || null,
    amount_label: record.amountPlaceholder.trim() || null,
    due_date_label: record.dueDateLabel.trim() || null,
    status: record.status ?? null,
    last_payment_note: record.lastPaymentNote.trim() || null,
  };

  const query = cleanId
    ? authCheck.data.client
        .from('fee_records')
        .update(sharedFields)
        .eq('id', cleanId)
        .select('*')
        .single()
    : authCheck.data.client
        .from('fee_records')
        .insert({
          student_name: record.studentName.trim() || 'To be confirmed',
          ...sharedFields,
          created_at: new Date().toISOString(),
        })
        .select('*')
        .single();

  const { data, error } = await query;
  if (error || !data) {
    const msg = error?.message ?? 'Failed to save fee record in Supabase.';
    const missing = isSchemaColumnOrTableError(msg);
    return { ok: false, error: `fee_records: ${msg}`, schemaMissingHint: missing, tableMissing: missing };
  }
  return { ok: true, data: mapFeeRecordRow(data as Record<string, unknown>, 0) };
}

export async function deleteSupabaseFeeRecord(
  id: string,
): Promise<RepositoryActionResult & { tableMissing?: boolean }> {
  const authCheck = await verifyAdminSupabaseClient('delete');
  if (!authCheck.ok || !authCheck.data) {
    return {
      ok: false,
      error: authCheck.error,
      schemaMissingHint: authCheck.schemaMissingHint,
      permissionDenied: authCheck.permissionDenied,
      suggestedSql: authCheck.suggestedSql,
    };
  }

  const cleanId = normalizeNullableUuid(id);
  if (!cleanId) {
    return {
      ok: false,
      error: 'fee_records: Cannot delete record in Supabase because it does not have a valid UUID.',
    };
  }

  const { data, error } = await authCheck.data.client
    .from('fee_records')
    .delete()
    .eq('id', cleanId)
    .select('id');

  if (error) {
    const missing = isSchemaColumnOrTableError(error.message);
    const permissionDenied = isPermissionOrRlsError(error);
    return {
      ok: false,
      error: `fee_records: ${error.message}`,
      schemaMissingHint: missing,
      tableMissing: missing,
      permissionDenied,
      suggestedSql:
        missing || permissionDenied ? getMinimumFeeRecordDeleteSql(missing) : undefined,
    };
  }

  if (!data || data.length === 0) {
    return {
      ok: false,
      error:
        'fee_records: Supabase confirmed 0 deleted rows. Either the record no longer exists or DELETE/SELECT RLS policies on public.fee_records prevented deletion.',
      permissionDenied: true,
      suggestedSql: getMinimumFeeRecordDeleteSql(false),
    };
  }

  return { ok: true };
}

export async function insertSupabasePayment(
  payment: Omit<AdminPaymentHistoryItem, 'id'>,
): Promise<RepositoryActionResult<AdminPaymentHistoryItem> & { tableMissing?: boolean }> {
  const authCheck = await verifyAdminSupabaseClient('insert');
  if (!authCheck.ok || !authCheck.data) {
    return { ok: false, error: authCheck.error, schemaMissingHint: authCheck.schemaMissingHint };
  }

  const { data, error } = await authCheck.data.client
    .from('payments')
    .insert({
      invoice_code: payment.invoiceCode.trim() || null,
      student_name: payment.studentName.trim() || 'To be confirmed',
      amount_label: payment.amountPlaceholder.trim() || null,
      method_label: payment.methodPlaceholder.trim() || null,
      recorded_at: new Date().toISOString(),
      notes: payment.notes.trim() || null,
    })
    .select('*')
    .single();

  if (error || !data) {
    const msg = error?.message ?? 'Failed to log payment in Supabase.';
    const missing = isSchemaColumnOrTableError(msg);
    return { ok: false, error: `payments: ${msg}`, schemaMissingHint: missing, tableMissing: missing };
  }
  return { ok: true, data: mapPaymentRow(data as Record<string, unknown>, 0) };
}

export async function clearSupabasePaymentHistory(): Promise<
  RepositoryActionResult<{ deletedCount: number }> & { tableMissing?: boolean }
> {
  const authCheck = await verifyAdminSupabaseClient('delete');
  if (!authCheck.ok || !authCheck.data) {
    return {
      ok: false,
      error: authCheck.error,
      schemaMissingHint: authCheck.schemaMissingHint,
      permissionDenied: authCheck.permissionDenied,
      suggestedSql: authCheck.suggestedSql,
    };
  }

  const { count: existingCount, error: countError } = await authCheck.data.client
    .from('payments')
    .select('id', { count: 'exact', head: true });

  if (countError) {
    const missing = isSchemaColumnOrTableError(countError.message);
    const permissionDenied = isPermissionOrRlsError(countError);
    return {
      ok: false,
      error: `payments: ${countError.message}`,
      schemaMissingHint: missing,
      tableMissing: missing,
      permissionDenied,
      suggestedSql: missing || permissionDenied ? getMinimumPaymentClearSql(missing) : undefined,
    };
  }

  const { data, error } = await authCheck.data.client
    .from('payments')
    .delete()
    .not('id', 'is', null)
    .select('id');

  if (error) {
    const missing = isSchemaColumnOrTableError(error.message);
    const permissionDenied = isPermissionOrRlsError(error);
    return {
      ok: false,
      error: `payments: ${error.message}`,
      schemaMissingHint: missing,
      tableMissing: missing,
      permissionDenied,
      suggestedSql: missing || permissionDenied ? getMinimumPaymentClearSql(missing) : undefined,
    };
  }

  const deletedCount = data?.length ?? 0;
  if ((existingCount ?? 0) > 0 && deletedCount === 0) {
    return {
      ok: false,
      error: `payments: Found ${existingCount} payment history rows in Supabase, but 0 rows were deleted. Check DELETE and SELECT RLS policies on public.payments.`,
      permissionDenied: true,
      suggestedSql: getMinimumPaymentClearSql(false),
    };
  }

  return { ok: true, data: { deletedCount } };
}

export async function fetchSupabaseCmsSnapshot(): Promise<
  RepositoryActionResult<Record<string, unknown> | null>
> {
  if (!isSupabaseConfigured || !rawSupabase) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const { data, error } = await rawSupabase
    .from('site_settings')
    .select('settings')
    .eq('id', 'default')
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      error: `site_settings: ${error.message}`,
      schemaMissingHint: isSchemaColumnOrTableError(error.message),
    };
  }

  const settingsObj =
    data && typeof data === 'object' && data.settings && typeof data.settings === 'object'
      ? (data.settings as Record<string, unknown>)
      : null;

  return { ok: true, data: settingsObj };
}

export async function saveSupabaseCmsSnapshot(
  snapshot: Record<string, unknown>,
): Promise<RepositoryActionResult> {
  const authCheck = await verifyAdminSupabaseClient('update');
  if (!authCheck.ok || !authCheck.data) {
    return {
      ok: false,
      error: authCheck.error,
      schemaMissingHint: authCheck.schemaMissingHint,
    };
  }

  const { error } = await authCheck.data.client.from('site_settings').upsert(
    {
      id: 'default',
      settings: snapshot,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  );

  if (error) {
    const missing = isSchemaColumnOrTableError(error.message);
    const permissionDenied = isPermissionOrRlsError(error);
    return {
      ok: false,
      error: `site_settings: ${error.message}`,
      schemaMissingHint: missing,
      permissionDenied,
      suggestedSql:
        missing || permissionDenied ? getMinimumSiteSettingsWriteSql(missing) : undefined,
    };
  }

  return { ok: true };
}

function normalizeReviewStatus(raw: unknown): ReviewModerationStatus {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (val === 'approved' || val === 'rejected' || val === 'pending') {
    return val;
  }
  return 'pending';
}

function mapAdminReviewRow(row: Record<string, unknown>, index: number): AdminModeratedReview {
  const numericRating = Number(row.rating);
  const rating =
    Number.isInteger(numericRating) && numericRating >= 1 && numericRating <= 5
      ? numericRating
      : 5;

  return {
    id: String(row.id ?? `rev-${index}`),
    reviewerName: typeof row.reviewer_name === 'string' ? row.reviewer_name.trim() : '',
    rating,
    reviewText: typeof row.review_text === 'string' ? row.review_text.trim() : '',
    status: normalizeReviewStatus(row.status),
    createdAt: typeof row.created_at === 'string' ? row.created_at : '',
    moderatedAt: typeof row.moderated_at === 'string' ? row.moderated_at : null,
    moderatedBy: typeof row.moderated_by === 'string' ? row.moderated_by : null,
  };
}

export async function fetchApprovedSupabaseReviews(): Promise<
  RepositoryActionResult<PublicApprovedReview[]>
> {
  await initSupabaseClient();
  if (!isSupabaseConfigured || !rawSupabase) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const { data, error } = await rawSupabase.rpc('get_approved_reviews');
  if (error) {
    const missing = isMissingRpcError(error) || isSchemaColumnOrTableError(error.message ?? '');
    return {
      ok: false,
      error: error.message || 'Unable to load approved reviews.',
      schemaMissingHint: missing,
    };
  }

  const rows = Array.isArray(data) ? data : [];
  const mapped: PublicApprovedReview[] = rows
    .map((item, idx) => {
      const row = item as Record<string, unknown>;
      const rating = Number(row.rating);
      const reviewerName =
        typeof row.reviewer_name === 'string' ? row.reviewer_name.trim() : '';
      const reviewText = typeof row.review_text === 'string' ? row.review_text.trim() : '';
      if (
        !reviewerName ||
        !reviewText ||
        !Number.isInteger(rating) ||
        rating < 1 ||
        rating > 5
      ) {
        return null;
      }
      return {
        id: String(row.id ?? `pub-rev-${idx}`),
        reviewerName,
        rating,
        reviewText,
        createdAt: typeof row.created_at === 'string' ? row.created_at : '',
      };
    })
    .filter((item): item is PublicApprovedReview => item !== null);

  return { ok: true, data: mapped };
}

export async function submitPublicSupabaseReview(input: {
  reviewerName: string;
  rating: number;
  reviewText: string;
}): Promise<RepositoryActionResult> {
  await initSupabaseClient();
  if (!isSupabaseConfigured || !rawSupabase) {
    return {
      ok: false,
      error: 'Online review submissions are currently unavailable because the database is not configured.',
    };
  }

  const reviewerName = input.reviewerName.trim();
  const reviewText = input.reviewText.trim();
  const rating = Math.trunc(input.rating);

  if (reviewerName.length < 2 || reviewerName.length > 80) {
    return { ok: false, error: 'Please enter your name (2 to 80 characters).' };
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: 'Please select a star rating between 1 and 5.' };
  }
  if (reviewText.length < 10 || reviewText.length > 1000) {
    return { ok: false, error: 'Please write a review between 10 and 1000 characters.' };
  }
  if (containsUnsafeHtml([reviewerName, reviewText])) {
    return { ok: false, error: 'HTML tags (< or >) are not permitted.' };
  }

  // Insert without .select() / RETURNING so anonymous users never require SELECT access.
  const { error } = await rawSupabase.from('reviews').insert({
    reviewer_name: reviewerName,
    rating,
    review_text: reviewText,
    status: 'pending' as ReviewModerationStatus,
  });

  if (error) {
    const missing = isSchemaColumnOrTableError(error.message ?? '');
    const permissionDenied = isPermissionOrRlsError(error);
    return {
      ok: false,
      error: missing
        ? 'Reviews table is not deployed in Supabase yet. Apply reviews_moderation_migration.sql first.'
        : permissionDenied
          ? 'Review submission was blocked by database permissions. Please ensure reviews_moderation_migration.sql has been applied.'
          : error.message || 'Unable to submit your review right now.',
      schemaMissingHint: missing,
      permissionDenied,
    };
  }

  return { ok: true };
}

export async function fetchAdminSupabaseReviews(): Promise<
  RepositoryActionResult<AdminModeratedReview[]>
> {
  const authCheck = await verifyAdminSupabaseClient('select');
  if (!authCheck.ok || !authCheck.data) {
    return {
      ok: false,
      error: authCheck.error,
      schemaMissingHint: authCheck.schemaMissingHint,
      permissionDenied: authCheck.permissionDenied,
      suggestedSql: authCheck.suggestedSql,
    };
  }

  const { data, error } = await authCheck.data.client
    .from('reviews')
    .select('id, reviewer_name, rating, review_text, status, created_at, moderated_at, moderated_by')
    .order('created_at', { ascending: false });

  if (error) {
    const missing = isSchemaColumnOrTableError(error.message ?? '');
    const permissionDenied = isPermissionOrRlsError(error);
    return {
      ok: false,
      error: `reviews: ${error.message}`,
      schemaMissingHint: missing,
      permissionDenied,
    };
  }

  return {
    ok: true,
    data: (data ?? []).map((row, idx) => mapAdminReviewRow(row as Record<string, unknown>, idx)),
  };
}

export async function moderateSupabaseReview(
  id: string,
  decision: 'approved' | 'rejected',
): Promise<RepositoryActionResult<AdminModeratedReview>> {
  const cleanId = normalizeNullableUuid(id);
  if (!cleanId) {
    return { ok: false, error: 'Invalid review ID (expected UUID).' };
  }

  const authCheck = await verifyAdminSupabaseClient('update');
  if (!authCheck.ok || !authCheck.data) {
    return {
      ok: false,
      error: authCheck.error,
      schemaMissingHint: authCheck.schemaMissingHint,
      permissionDenied: authCheck.permissionDenied,
      suggestedSql: authCheck.suggestedSql,
    };
  }

  const { data, error } = await authCheck.data.client
    .from('reviews')
    .update({
      status: decision,
      moderated_at: new Date().toISOString(),
      moderated_by: authCheck.data.userId,
    })
    .eq('id', cleanId)
    .select('id, reviewer_name, rating, review_text, status, created_at, moderated_at, moderated_by')
    .single();

  if (error || !data) {
    const msg = error?.message ?? 'Failed to update review moderation status.';
    return {
      ok: false,
      error: `reviews: ${msg}`,
      schemaMissingHint: isSchemaColumnOrTableError(msg),
      permissionDenied: isPermissionOrRlsError(error),
    };
  }

  return {
    ok: true,
    data: mapAdminReviewRow(data as Record<string, unknown>, 0),
  };
}

export async function updateSupabaseReview(
  id: string,
  input: {
    reviewerName: string;
    rating: number;
    reviewText: string;
  },
): Promise<RepositoryActionResult<AdminModeratedReview>> {
  const cleanId = normalizeNullableUuid(id);
  if (!cleanId) {
    return { ok: false, error: 'Invalid review ID (expected UUID).' };
  }

  const reviewerName = input.reviewerName.trim();
  const reviewText = input.reviewText.trim();
  const rating = Math.trunc(input.rating);

  if (reviewerName.length < 2 || reviewerName.length > 80) {
    return { ok: false, error: 'Reviewer name must be between 2 and 80 characters.' };
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: 'Rating must be between 1 and 5 stars.' };
  }
  if (reviewText.length < 10 || reviewText.length > 1000) {
    return { ok: false, error: 'Review text must be between 10 and 1000 characters.' };
  }
  if (containsUnsafeHtml([reviewerName, reviewText])) {
    return { ok: false, error: 'HTML tags (< or >) are not permitted.' };
  }

  const authCheck = await verifyAdminSupabaseClient('update');
  if (!authCheck.ok || !authCheck.data) {
    return {
      ok: false,
      error: authCheck.error,
      schemaMissingHint: authCheck.schemaMissingHint,
      permissionDenied: authCheck.permissionDenied,
      suggestedSql: authCheck.suggestedSql,
    };
  }

  // Update content columns only so existing moderation status (pending/approved/rejected) is preserved.
  const { data, error } = await authCheck.data.client
    .from('reviews')
    .update({
      reviewer_name: reviewerName,
      rating,
      review_text: reviewText,
    })
    .eq('id', cleanId)
    .select('id, reviewer_name, rating, review_text, status, created_at, moderated_at, moderated_by')
    .single();

  if (error || !data) {
    const msg = error?.message ?? 'Failed to save review changes.';
    return {
      ok: false,
      error: `reviews: ${msg}${error?.code ? ` (code ${error.code})` : ''}`,
      schemaMissingHint: isSchemaColumnOrTableError(msg),
      permissionDenied: isPermissionOrRlsError(error),
    };
  }

  return {
    ok: true,
    data: mapAdminReviewRow(data as Record<string, unknown>, 0),
  };
}

export async function deleteSupabaseReview(id: string): Promise<RepositoryActionResult> {
  const cleanId = normalizeNullableUuid(id);
  if (!cleanId) {
    return { ok: false, error: 'Invalid review ID (expected UUID).' };
  }

  const authCheck = await verifyAdminSupabaseClient('delete');
  if (!authCheck.ok || !authCheck.data) {
    return {
      ok: false,
      error: authCheck.error,
      schemaMissingHint: authCheck.schemaMissingHint,
      permissionDenied: authCheck.permissionDenied,
      suggestedSql: authCheck.suggestedSql,
    };
  }

  const { data, error } = await authCheck.data.client
    .from('reviews')
    .delete()
    .eq('id', cleanId)
    .select('id');

  if (error) {
    const msg = error.message ?? 'Failed to delete review.';
    return {
      ok: false,
      error: `reviews: ${msg}`,
      schemaMissingHint: isSchemaColumnOrTableError(msg),
      permissionDenied: isPermissionOrRlsError(error),
    };
  }

  if (!data || data.length === 0) {
    return {
      ok: false,
      error: 'reviews: 0 rows deleted. Either the review no longer exists or admin DELETE policy blocked it.',
      permissionDenied: true,
    };
  }

  return { ok: true };
}


