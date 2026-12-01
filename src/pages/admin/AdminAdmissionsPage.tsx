import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Eye, Search, UserPlus } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { isValidUuid } from '@/src/services/supabaseAcademyService';
import type { AdminApplication, AdminBatch, AdmissionDecisionStatus } from '@/src/types/admin';
import {
  AdminEmptyState,
  AdminModal,
  AdminPageHeader,
  AdminStatusBadge,
} from '@/src/components/admin/AdminPrimitives';
import { useAdminToast } from '@/src/components/admin/AdminToastContext';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Select } from '@/src/components/ui/Select';
import { Textarea } from '@/src/components/ui/Textarea';

type AdmissionFilterStatus = 'All' | 'pending-review' | 'Approved' | 'Rejected';

const STATUS_FILTERS: { value: AdmissionFilterStatus; label: string }[] = [
  { value: 'All', label: 'All' },
  { value: 'pending-review', label: 'Pending' },
  { value: 'Approved', label: 'Approved' },
  { value: 'Rejected', label: 'Rejected' },
];

function parseAdmissionStatusParam(raw: string | null): AdmissionFilterStatus {
  if (!raw) return 'All';
  if (raw === 'Pending') return 'pending-review';
  const match = STATUS_FILTERS.find((item) => item.value === raw);
  return match ? match.value : 'All';
}

const ADMISSION_BADGE: Record<
  AdmissionDecisionStatus,
  'warning' | 'success' | 'danger'
> = {
  Pending: 'warning',
  Approved: 'success',
  Rejected: 'danger',
};

export function AdminAdmissionsPage() {
  useDocumentTitle('Admission Management');
  const { showToast } = useAdminToast();
  const { state, isBackendConnected, reviewAdmission, convertAdmissionToStudent } =
    useAcademyState();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<AdmissionFilterStatus>(() =>
    parseAdmissionStatusParam(searchParams.get('status')),
  );

  useEffect(() => {
    setStatusFilter(parseAdmissionStatusParam(searchParams.get('status')));
  }, [searchParams]);

  function handleStatusFilterChange(next: AdmissionFilterStatus) {
    setStatusFilter(next);
    const nextParams = new URLSearchParams(searchParams);
    if (next === 'All') {
      nextParams.delete('status');
    } else {
      nextParams.set('status', next);
    }
    setSearchParams(nextParams, { replace: true });
  }

  const databaseBackedBatches = useMemo(
    () =>
      state.batches.filter(
        (b) => isValidUuid(b.id) && (!isBackendConnected || b.isDatabaseBacked !== false),
      ),
    [state.batches, isBackendConnected],
  );

  function isLocalOnlyBatch(batch: AdminBatch | undefined, batchId: string): boolean {
    if (!batchId || !isBackendConnected) return false;
    return !isValidUuid(batchId) || batch?.isDatabaseBacked === false;
  }

  const [reviewingApp, setReviewingApp] = useState<AdminApplication | null>(null);
  const [decisionStatus, setDecisionStatus] = useState<AdmissionDecisionStatus>('Pending');
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [convertApp, setConvertApp] = useState<AdminApplication | null>(null);
  const [targetBatchId, setTargetBatchId] = useState(databaseBackedBatches[0]?.id ?? '');
  const [convertError, setConvertError] = useState<string | null>(null);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.applications.filter((app) => {
      const matchesQ =
        !q ||
        app.applicantName.toLowerCase().includes(q) ||
        app.referencePlaceholder.toLowerCase().includes(q) ||
        (app.cnicMasked ?? '').toLowerCase().includes(q) ||
        app.id.toLowerCase().includes(q) ||
        app.contactPlaceholder.toLowerCase().includes(q) ||
        app.requestedProgram.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === 'All'
          ? true
          : statusFilter === 'pending-review'
            ? app.status === 'Pending'
            : app.status === statusFilter;
      return matchesQ && matchesStatus;
    });
  }, [state.applications, searchQuery, statusFilter]);

  function openReview(app: AdminApplication) {
    setReviewingApp(app);
    setDecisionStatus(app.status);
    setReviewerNotes(app.reviewerNotes);
  }

  async function handleSaveDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reviewingApp) return;

    setIsSaving(true);
    try {
      const res = await reviewAdmission(reviewingApp.id, decisionStatus, reviewerNotes);
      if (!res.ok) {
        showToast('Update Failed', res.error ?? 'Could not save admission decision.', 'warning');
        return;
      }
      showToast(
        'Application Updated',
        res.localOnly
          ? `${reviewingApp.applicantName} set to "${decisionStatus}" locally (Local Preview Mode).`
          : `${reviewingApp.applicantName} set to "${decisionStatus}" in Supabase.`,
      );
      setReviewingApp(null);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConvertToStudent() {
    if (!convertApp) return;
    setConvertError(null);
    const batch = state.batches.find((b) => b.id === targetBatchId) ?? null;

    if (isLocalOnlyBatch(batch ?? undefined, targetBatchId)) {
      setConvertError(
        `Cannot enroll applicant into "${batch?.name || targetBatchId}": this batch is local-only without a saved Supabase UUID. Save or select a database-backed batch in Batch Management first, or choose "Unassigned (Assign Later)".`,
      );
      return;
    }

    setIsSaving(true);
    try {
      const res = await convertAdmissionToStudent(convertApp, batch);
      if (!res.ok || !res.data) {
        setConvertError(res.error ?? 'Could not enroll applicant into Student Roster.');
        showToast(
          'Enrollment Failed',
          res.error ?? 'Could not enroll applicant into Student Roster.',
          'warning',
        );
        return;
      }

      showToast(
        'Applicant Enrolled as Student',
        res.localOnly
          ? `${convertApp.applicantName} enrolled locally (${res.data.studentCode} · Local Preview Mode).`
          : `${convertApp.applicantName} enrolled in Supabase Student Roster (${res.data.studentCode}).`,
      );
      setConvertApp(null);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Admission Applications"
        description="Review incoming student registrations, record admission decisions, and enroll approved applicants into the roster."
      />

      <Card padding="md" className="space-y-4">
        <div className="space-y-3">
          <div className="relative max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B] dark:text-[#8499B8]"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Search by applicant name, reference, or program..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 w-full rounded-[10px] border border-[#E2E8F0] bg-white pl-10 pr-4 text-sm text-[#07152C] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#D5A52B]/60 dark:border-white/15 dark:bg-[#07152C] dark:text-white dark:placeholder:text-[#8499B8]"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {STATUS_FILTERS.map((st) => (
              <button
                key={st.value}
                type="button"
                onClick={() => handleStatusFilterChange(st.value)}
                className={`rounded-[10px] border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === st.value
                    ? 'border-[#07152C] bg-[#07152C] text-white dark:border-[#D5A52B] dark:bg-[#D5A52B] dark:text-[#050D1B]'
                    : 'border-[#E2E8F0] bg-[#F5F7FA] text-[#07152C] hover:border-[#07152C]/40 dark:border-white/15 dark:bg-[#162B4D] dark:text-[#E2E8F0]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-[12px] border border-[#E2E8F0] dark:border-white/10">
          {filteredApps.length === 0 ? (
            <AdminEmptyState
              title={
                state.applications.length === 0
                  ? 'No admission applications received yet'
                  : 'No applications match your filter'
              }
              description={
                state.applications.length === 0
                  ? 'Registrations submitted on the public /register page will appear here for review.'
                  : 'Try clearing the status filter or search query.'
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F5F7FA] text-[#64748B] dark:bg-[#07152C] dark:text-[#A3B4CC]">
                  <tr className="border-b border-[#E2E8F0] dark:border-white/10">
                    <th className="px-4 py-3 font-semibold">Reference</th>
                    <th className="px-4 py-3 font-semibold">Applicant</th>
                    <th className="px-4 py-3 font-semibold">Program</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] bg-white dark:divide-white/10 dark:bg-[#0F213B]">
                  {filteredApps.map((app) => (
                    <tr
                      key={app.id}
                      className="hover:bg-[#F5F7FA]/60 dark:hover:bg-[#162B4D]/60"
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-[#07152C] dark:text-[#D5A52B] whitespace-nowrap">
                        {app.referencePlaceholder ? (
                          app.referencePlaceholder
                        ) : (
                          <span className="font-sans font-normal text-[#64748B] dark:text-[#7F95B8]">
                            —
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#07152C] dark:text-white">
                          {app.applicantName}
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-[#A3B4CC]">
                          Age {app.age} {app.isMinor ? '(Minor · Guardian Listed)' : '(Adult)'}
                          {app.cnicMasked ? ` · CNIC ${app.cnicMasked}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[#07152C] dark:text-[#E2E8F0]">
                        {app.requestedProgram}
                      </td>
                      <td className="px-4 py-3">
                        <AdminStatusBadge
                          label={app.convertedToStudent ? 'Enrolled as Student' : app.status}
                          variant={app.convertedToStudent ? 'navy' : ADMISSION_BADGE[app.status]}
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openReview(app)}
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Review</span>
                          </Button>
                          {app.status === 'Approved' && !app.convertedToStudent && (
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              onClick={() => {
                                setTargetBatchId(databaseBackedBatches[0]?.id ?? '');
                                setConvertError(null);
                                setConvertApp(app);
                              }}
                            >
                              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Convert</span>
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>

      <AdminModal
        open={Boolean(reviewingApp)}
        onClose={() => setReviewingApp(null)}
        title={`Application Review — ${reviewingApp?.applicantName ?? ''}`}
        subtitle={reviewingApp?.referencePlaceholder || undefined}
      >
        {reviewingApp && (
          <form onSubmit={handleSaveDecision} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-[12px] border border-[#E2E8F0] bg-[#F5F7FA] p-4 text-xs dark:border-white/10 dark:bg-[#07152C]">
              <div>
                <p className="text-[#64748B] dark:text-[#A3B4CC]">Applicant Age</p>
                <p className="font-bold text-[#07152C] dark:text-white tabular-nums">
                  {reviewingApp.age} years ({reviewingApp.isMinor ? 'Minor' : 'Adult'})
                </p>
              </div>
              <div>
                <p className="text-[#64748B] dark:text-[#A3B4CC]">Guardian / Emergency Contact</p>
                <p className="font-bold text-[#07152C] dark:text-white">
                  {reviewingApp.guardianName}
                </p>
              </div>
              <div>
                <p className="text-[#64748B] dark:text-[#A3B4CC]">Contact Details</p>
                <p className="font-bold text-[#07152C] dark:text-white">
                  {reviewingApp.contactPlaceholder}
                </p>
              </div>
              <div>
                <p className="text-[#64748B] dark:text-[#A3B4CC]">Requested Program</p>
                <p className="font-bold text-[#07152C] dark:text-white">
                  {reviewingApp.requestedProgram}
                </p>
              </div>
              <div>
                <p className="text-[#64748B] dark:text-[#A3B4CC]">CNIC (Masked)</p>
                <p className="font-mono font-bold text-[#07152C] dark:text-white">
                  {reviewingApp.cnicMasked || 'Not recorded'}
                </p>
              </div>
            </div>

            <Select
              label="Admission Decision Status"
              value={decisionStatus}
              onChange={(e) => setDecisionStatus(e.target.value as AdmissionDecisionStatus)}
              options={[
                { value: 'Pending', label: 'Pending' },
                { value: 'Approved', label: 'Approved' },
                { value: 'Rejected', label: 'Rejected' },
              ]}
            />

            <Textarea
              label="Reviewer Notes"
              value={reviewerNotes}
              onChange={(e) => setReviewerNotes(e.target.value)}
              placeholder="Document evaluation feedback, missing guardian details, or batch note..."
            />

            <div className="flex justify-end gap-3 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setReviewingApp(null)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
                {isSaving ? 'Saving...' : 'Save Decision'}
              </Button>
            </div>
          </form>
        )}
      </AdminModal>

      <AdminModal
        open={Boolean(convertApp)}
        onClose={() => setConvertApp(null)}
        title="Convert Approved Applicant to Student"
        subtitle={convertApp ? `Enrolling ${convertApp.applicantName}` : undefined}
        maxWidth="md"
      >
        {convertApp && (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-[#64748B] dark:text-[#A3B4CC]">
              Select the initial batch for{' '}
              <strong className="text-[#07152C] dark:text-white">{convertApp.applicantName}</strong>{' '}
              ({convertApp.requestedProgram}).
            </p>
            <Select
              label="Assign Initial Batch"
              value={targetBatchId}
              onChange={(e) => {
                setTargetBatchId(e.target.value);
                setConvertError(null);
              }}
              options={[
                { value: '', label: 'Unassigned (Assign Later)' },
                ...state.batches.map((b) => ({
                  value: b.id,
                  label: isLocalOnlyBatch(b, b.id)
                    ? `${b.name} (Local only — save in Batches first)`
                    : b.name,
                })),
              ]}
            />
            {convertError && (
              <p role="alert" className="text-xs font-semibold text-[#C8202B] dark:text-[#FCA5A5]">
                {convertError}
              </p>
            )}
            <div className="flex justify-end gap-3 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConvertApp(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={isSaving}
                onClick={() => void handleConvertToStudent()}
              >
                {isSaving ? 'Enrolling...' : 'Confirm Student Enrollment'}
              </Button>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
}
