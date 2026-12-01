import {
  initSupabaseClient,
  isSupabaseConfigured,
  rawSupabase,
} from '@/src/services/supabaseClient';
import type {
  AdminApplication,
  AdminStudent,
  AdmissionDecisionStatus,
  StudentStatus,
} from '@/src/types/admin';

/**
 * Verified Core Supabase Repository
 *
 * Maps against:
 *   - public.profiles (id, role, full_name)
 *   - public.students (id, full_name, guardian_profile_id, created_at, ...)
 *   - public.admissions (id, reference_code, status, created_at, ...)
 *
 * All status mapping respects Postgres CHECK constraints:
 *   - admissions.status: 'pending' | 'under_review' | 'accepted' | 'rejected' | 'waitlisted'
 */

export type DbAdmissionStatus =
  | 'pending'
  | 'under_review'
  | 'accepted'
  | 'rejected'
  | 'waitlisted';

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
}

export function mapDbAdmissionStatusToUi(raw: string | null | undefined): AdmissionDecisionStatus {
  switch ((raw ?? '').toLowerCase()) {
    case 'under_review':
      return 'Under Review';
    case 'accepted':
    case 'approved':
      return 'Approved';
    case 'rejected':
      return 'Rejected';
    case 'waitlisted':
      return 'More Information Required';
    case 'pending':
    default:
      return 'Pending';
  }
}

export function mapUiAdmissionStatusToDb(status: AdmissionDecisionStatus): DbAdmissionStatus {
  switch (status) {
    case 'Under Review':
      return 'under_review';
    case 'Approved':
      return 'accepted';
    case 'Rejected':
      return 'rejected';
    case 'More Information Required':
      return 'waitlisted';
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

function normalizeNullableUuid(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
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
    convertedToStudent: Boolean(row.converted_to_student),
  };
}

export async function fetchCoreSupabaseData(): Promise<
  RepositoryActionResult<{
    students: AdminStudent[];
    applications: AdminApplication[];
  }>
> {
  if (!isSupabaseConfigured || !rawSupabase) {
    return { ok: false, error: 'Supabase is not configured in this environment.' };
  }

  const [studentsRes, admissionsRes] = await Promise.all([
    rawSupabase.from('students').select('*').order('created_at', { ascending: false }),
    rawSupabase.from('admissions').select('*').order('created_at', { ascending: false }),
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

  return {
    ok: true,
    data: {
      students: (studentsRes.data ?? []).map((r, i) =>
        mapStudentRow(r as Record<string, unknown>, i),
      ),
      applications: (admissionsRes.data ?? []).map((r, i) =>
        mapAdmissionRow(r as Record<string, unknown>, i),
      ),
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
): Promise<RepositoryActionResult<{ application: AdminApplication }>> {
  if (!isSupabaseConfigured || !rawSupabase) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const payload = {
    applicant_name: input.studentName,
    date_of_birth: input.dateOfBirth || null,
    age: input.age,
    is_minor: input.isMinor,
    gender: input.gender || null,
    city_area: input.cityArea,
    phone: input.studentPhone || input.guardianPhone,
    email: input.studentEmail || input.guardianEmail || null,
    student_phone: input.studentPhone || null,
    student_email: input.studentEmail || null,
    guardian_name: input.guardianName,
    relationship: input.relationship,
    guardian_phone: input.guardianPhone,
    whatsapp_number: input.whatsappNumber,
    guardian_email: input.guardianEmail || null,
    requested_program: input.requestedProgram,
    experience_level: input.previousExperience,
    preferred_batch: input.preferredBatch,
    additional_message: input.additionalMessage || null,
    guardian_consent: input.guardianConsent,
    privacy_consent: input.privacyConsent,
    photography_consent: input.photographyConsent,
    status: 'pending' as DbAdmissionStatus,
  };

  // 1. Prefer secure RPC that validates, inserts, and returns only the persisted row's
  //    real reference_code / id without requiring a public SELECT policy on admissions.
  const rpcRes = await rawSupabase.rpc('submit_public_admission', {
    p_payload: payload,
  });

  if (!rpcRes.error) {
    const row = Array.isArray(rpcRes.data)
      ? (rpcRes.data[0] as Record<string, unknown> | undefined)
      : (rpcRes.data as Record<string, unknown> | null);

    if (row && (typeof row.reference_code === 'string' || typeof row.id === 'string')) {
      return {
        ok: true,
        data: {
          application: mapAdmissionRow(
            {
              ...row,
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
    }

    return {
      ok: false,
      error: 'Admission RPC did not return a persisted application record.',
    };
  }

  if (!isMissingRpcError(rpcRes.error)) {
    const rpcMsg = rpcRes.error.message || 'Unable to submit admission application to Supabase.';
    return {
      ok: false,
      error: rpcMsg,
      schemaMissingHint: isSchemaColumnOrTableError(rpcMsg),
    };
  }

  // 2. Fallback when submit_public_admission RPC is not deployed yet:
  //    try insert().select('*').single(), and only if SELECT is blocked by RLS (42501),
  //    perform minimal insert without fabricating a reference code.
  const { data, error } = await rawSupabase
    .from('admissions')
    .insert(payload)
    .select('*')
    .single();

  if (!error && data) {
    return {
      ok: true,
      data: { application: mapAdmissionRow(data as Record<string, unknown>, 0) },
    };
  }

  const isSelectRlsError =
    error?.code === '42501' ||
    (error?.message ?? '').toLowerCase().includes('row-level security') ||
    (error?.message ?? '').toLowerCase().includes('permission denied');

  if (isSelectRlsError) {
    const minimalRes = await rawSupabase.from('admissions').insert(payload);
    if (!minimalRes.error) {
      return {
        ok: true,
        data: {
          application: {
            id: '',
            referencePlaceholder: '',
            applicantName: input.studentName,
            age: input.age,
            isMinor: input.isMinor,
            guardianName: input.guardianName,
            contactPlaceholder: input.whatsappNumber || input.guardianPhone,
            requestedProgram: input.requestedProgram,
            experienceLevel: input.previousExperience,
            submittedLabel: formatReadableDate(new Date().toISOString()),
            status: 'Pending',
            reviewerNotes: input.additionalMessage || '',
            convertedToStudent: false,
          },
        },
      };
    }

    const minimalMsg =
      minimalRes.error.message || 'Unable to submit admission application to Supabase.';
    return {
      ok: false,
      error: minimalMsg,
      schemaMissingHint: isSchemaColumnOrTableError(minimalMsg),
    };
  }

  const msg = error?.message ?? 'Unable to submit admission application to Supabase.';
  return {
    ok: false,
    error: msg,
    schemaMissingHint: isSchemaColumnOrTableError(msg),
  };
}

export async function lookupSupabaseApplicationStatus(
  referenceCode: string,
  contactDigits: string,
): Promise<RepositoryActionResult<AdminApplication | null>> {
  if (!isSupabaseConfigured || !rawSupabase) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const cleanRef = referenceCode.trim();
  const cleanDigits = contactDigits.replace(/\D/g, '');
  if (!cleanRef || cleanDigits.length < 7) {
    return {
      ok: false,
      error:
        'Please enter both your persisted Application Reference ID and the phone/WhatsApp number submitted on your form.',
    };
  }

  const rpcRes = await rawSupabase.rpc('lookup_application_status', {
    p_reference_code: cleanRef,
    p_contact_digits: cleanDigits,
  });

  if (!rpcRes.error && Array.isArray(rpcRes.data)) {
    const first = rpcRes.data[0] as Record<string, unknown> | undefined;
    if (!first) return { ok: true, data: null };
    return {
      ok: true,
      data: {
        id: '',
        referencePlaceholder:
          typeof first.reference_code === 'string' ? first.reference_code.trim() : '',
        applicantName: '',
        age: 0,
        isMinor: false,
        guardianName: '',
        contactPlaceholder: '',
        requestedProgram: '',
        experienceLevel: '',
        submittedLabel: formatReadableDate(first.created_at),
        status: mapDbAdmissionStatusToUi(
          typeof first.status === 'string' ? first.status : 'pending',
        ),
        reviewerNotes: '',
        convertedToStudent: false,
      },
    };
  }

  if (rpcRes.error && !isMissingRpcError(rpcRes.error)) {
    return {
      ok: false,
      error: rpcRes.error.message || 'Unable to verify application status.',
      schemaMissingHint: isSchemaColumnOrTableError(rpcRes.error.message ?? ''),
    };
  }

  return {
    ok: false,
    error:
      'Application status tracking is not enabled in Supabase yet (missing lookup_application_status RPC).',
    schemaMissingHint: true,
  };
}

interface VerifiedAdminClient {
  client: NonNullable<typeof rawSupabase>;
  userId: string;
  hasSessionJwt: boolean;
  adminProfilePassed: boolean;
}

async function verifyAdminSupabaseClient(
  operation: 'insert' | 'update' | 'delete',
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
        'Your authenticated administrator session is missing or expired. Sign in again on /sk-portal/login before saving student records.',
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
    return {
      ok: false,
      error: `Unable to verify administrator profile in public.profiles: ${profileError.message}`,
      schemaMissingHint: isSchemaColumnOrTableError(profileError.message),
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
        : 'Permission denied: your public.profiles row must have role = "admin" to manage student records.',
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

  return `${baseMessage} [${metaParts.join(', ')}]`;
}

export async function upsertSupabaseStudent(
  student: Omit<AdminStudent, 'id' | 'joinedLabel'>,
  existingId?: string,
): Promise<RepositoryActionResult<AdminStudent>> {
  const normalizedBatchId = normalizeNullableUuid(student.batchId);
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
  const normalizedBatchName = normalizedBatchId
    ? student.batchName.trim() || 'Unassigned'
    : 'Unassigned';

  const payload = {
    full_name: student.fullName,
    student_code: student.studentCode,
    age_group: student.ageGroup,
    contact: student.contactPlaceholder,
    guardian_name: student.guardianName,
    program: student.program,
    batch_id: normalizedBatchId,
    batch_name: normalizedBatchName,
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
    convertedToStudent?: boolean;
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
  if (patch.convertedToStudent !== undefined) {
    updatePayload.converted_to_student = patch.convertedToStudent;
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
  if (!isSupabaseConfigured || !rawSupabase) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const { error } = await rawSupabase.from('site_settings').upsert(
    {
      id: 'default',
      settings: snapshot,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  );

  if (error) {
    return {
      ok: false,
      error: `site_settings: ${error.message}`,
      schemaMissingHint: isSchemaColumnOrTableError(error.message),
    };
  }

  return { ok: true };
}
