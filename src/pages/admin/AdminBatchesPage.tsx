import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2, Users } from 'lucide-react';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { isValidUuid } from '@/src/services/supabaseAcademyService';
import type { AdminBatch, BatchStatus } from '@/src/types/admin';
import { containsUnsafeHtml } from '@/src/utils/validation';
import {
  AdminConfirmDialog,
  AdminEmptyState,
  AdminModal,
  AdminPageHeader,
  AdminStatusBadge,
} from '@/src/components/admin/AdminPrimitives';
import { useAdminToast } from '@/src/components/admin/AdminToastContext';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Select } from '@/src/components/ui/Select';

const BATCH_STATUS_BADGE: Record<BatchStatus, 'success' | 'warning' | 'danger' | 'neutral'> = {
  Open: 'success',
  Upcoming: 'warning',
  Full: 'danger',
  Archived: 'neutral',
};

export function AdminBatchesPage() {
  useDocumentTitle('Batch Management');
  const { showToast } = useAdminToast();
  const { state, isBackendConnected, saveBatch, removeBatch, saveStudent, setStudents } =
    useAcademyState();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminBatch | null>(null);
  const [assigningBatch, setAssigningBatch] = useState<AdminBatch | null>(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<AdminBatch | null>(null);

  const defaultProgram = state.programs[0]?.title ?? 'Tape Ball Batting';
  const defaultCoachId = state.coaches[0]?.id ?? '';

  const [name, setName] = useState('');
  const [programTitle, setProgramTitle] = useState(defaultProgram);
  const [coachId, setCoachId] = useState(defaultCoachId);
  const [capacity, setCapacity] = useState('15');
  const [timingPlaceholder, setTimingPlaceholder] = useState('');
  const [status, setStatus] = useState<BatchStatus>('Open');
  const [formError, setFormError] = useState<string | null>(null);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  function isLocalOnlyBatch(batch: AdminBatch): boolean {
    return isBackendConnected && (!isValidUuid(batch.id) || batch.isDatabaseBacked === false);
  }

  function getAssignedStudentIds(batchId: string): string[] {
    return state.students.filter((s) => s.batchId === batchId).map((s) => s.id);
  }

  function openCreate() {
    setEditing(null);
    setName('');
    setProgramTitle(defaultProgram);
    setCoachId(defaultCoachId);
    setCapacity('15');
    setTimingPlaceholder('');
    setStatus('Open');
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(batch: AdminBatch) {
    setEditing(batch);
    setName(batch.name);
    setProgramTitle(batch.programTitle);
    setCoachId(batch.coachId);
    setCapacity(String(batch.capacity));
    setTimingPlaceholder(batch.timingPlaceholder);
    setStatus(batch.status);
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSaveBatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setFormError('Batch name is required.');
      return;
    }
    if (containsUnsafeHtml([name, timingPlaceholder])) {
      setFormError('HTML tags (< or >) are not permitted.');
      return;
    }
    setFormError(null);
    const trimmedName = name.trim();
    const coach = state.coaches.find((c) => c.id === coachId);
    const parsedCap = Math.max(1, Number(capacity) || 12);

    setIsSaving(true);
    try {
      const payload: Omit<AdminBatch, 'id' | 'isDatabaseBacked'> = {
        name: trimmedName,
        programTitle,
        coachId,
        coachName: coach?.fullName ?? 'To Be Assigned',
        capacity: parsedCap,
        assignedStudentIds: editing?.assignedStudentIds ?? [],
        timingPlaceholder: timingPlaceholder.trim() || 'Schedule to be set',
        status,
      };
      const res = await saveBatch(payload, editing?.id);
      if (!res.ok) {
        setFormError(res.error ?? 'Failed to save batch.');
        return;
      }
      showToast(
        editing ? 'Batch Updated' : 'Batch Created',
        res.localOnly
          ? `${trimmedName} saved locally (Local Preview Mode).`
          : editing
            ? `${trimmedName} saved to Supabase.`
            : `${trimmedName} created in Supabase.`,
      );
      setFormOpen(false);
    } finally {
      setIsSaving(false);
    }
  }

  function openStudentAssignment(batch: AdminBatch) {
    if (isLocalOnlyBatch(batch)) {
      showToast(
        'Save Batch in Database First',
        `"${batch.name}" is local-only without a Supabase UUID. Edit and save this batch first before assigning students.`,
        'warning',
      );
      return;
    }
    setAssignError(null);
    setAssigningBatch(batch);
    setSelectedStudentIds(getAssignedStudentIds(batch.id));
  }

  async function handleSaveAssignedStudents() {
    if (!assigningBatch) return;
    if (isLocalOnlyBatch(assigningBatch)) {
      setAssignError(
        `Cannot assign students to "${assigningBatch.name}" because it is local-only without a saved Supabase UUID. Edit and save this batch first.`,
      );
      return;
    }

    setAssignError(null);
    const assignedSet = new Set(selectedStudentIds);
    setIsSaving(true);
    try {
      if (isBackendConnected) {
        for (const stu of state.students) {
          const shouldAssign = assignedSet.has(stu.id);
          const wasAssigned = stu.batchId === assigningBatch.id;
          if (shouldAssign && !wasAssigned) {
            const stuRes = await saveStudent(
              {
                studentCode: stu.studentCode,
                fullName: stu.fullName,
                ageGroup: stu.ageGroup,
                contactPlaceholder: stu.contactPlaceholder,
                guardianName: stu.guardianName,
                program: stu.program,
                batchId: assigningBatch.id,
                batchName: assigningBatch.name,
                status: stu.status,
                attendanceRate: stu.attendanceRate,
                notes: stu.notes,
              },
              stu.id,
            );
            if (!stuRes.ok) {
              setAssignError(stuRes.error ?? `Failed to assign ${stu.fullName} to batch.`);
              return;
            }
          } else if (!shouldAssign && wasAssigned) {
            const stuRes = await saveStudent(
              {
                studentCode: stu.studentCode,
                fullName: stu.fullName,
                ageGroup: stu.ageGroup,
                contactPlaceholder: stu.contactPlaceholder,
                guardianName: stu.guardianName,
                program: stu.program,
                batchId: '',
                batchName: 'Unassigned',
                status: stu.status,
                attendanceRate: stu.attendanceRate,
                notes: stu.notes,
              },
              stu.id,
            );
            if (!stuRes.ok) {
              setAssignError(stuRes.error ?? `Failed to unassign ${stu.fullName} from batch.`);
              return;
            }
          }
        }
      } else {
        setStudents((prev) =>
          prev.map((stu) => {
            if (assignedSet.has(stu.id)) {
              return { ...stu, batchId: assigningBatch.id, batchName: assigningBatch.name };
            }
            if (stu.batchId === assigningBatch.id) {
              return { ...stu, batchId: '', batchName: 'Unassigned' };
            }
            return stu;
          }),
        );
      }

      const nextStatus: BatchStatus =
        selectedStudentIds.length >= assigningBatch.capacity ? 'Full' : assigningBatch.status;
      if (nextStatus !== assigningBatch.status) {
        const statusRes = await saveBatch(
          {
            name: assigningBatch.name,
            programTitle: assigningBatch.programTitle,
            coachId: assigningBatch.coachId,
            coachName: assigningBatch.coachName,
            capacity: assigningBatch.capacity,
            assignedStudentIds: selectedStudentIds,
            timingPlaceholder: assigningBatch.timingPlaceholder,
            status: nextStatus,
          },
          assigningBatch.id,
        );
        if (!statusRes.ok) {
          setAssignError(statusRes.error ?? 'Roster updated, but batch status update failed.');
          return;
        }
      }

      showToast(
        'Batch Roster Updated',
        isBackendConnected
          ? `${selectedStudentIds.length} student(s) assigned to ${assigningBatch.name} in Supabase.`
          : `${selectedStudentIds.length} student(s) assigned locally (Local Preview Mode).`,
      );
      setAssigningBatch(null);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Batch Management"
        description="Organize training batches, assign coaches and enrolled students, and monitor group capacity."
        actions={
          <Button type="button" variant="primary" size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create Batch</span>
          </Button>
        }
      />

      {state.batches.length === 0 ? (
        <Card padding="md">
          <AdminEmptyState
            title="No training batches created yet"
            description="Create a training batch to group enrolled students by program track, timing, and supervising coach."
            action={
              <Button type="button" variant="primary" size="sm" onClick={openCreate}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create First Batch</span>
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:items-start">
          {state.batches.map((batch) => {
            const assignedIds = getAssignedStudentIds(batch.id);
            const fillPct = Math.min(
              100,
              Math.round((assignedIds.length / Math.max(1, batch.capacity)) * 100),
            );
            const localOnly = isLocalOnlyBatch(batch);

            return (
              <Card key={batch.id} padding="md" className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#A3B4CC]">
                      {batch.programTitle}
                    </p>
                    <h2 className="text-base font-bold text-[#07152C] dark:text-white truncate">
                      {batch.name}
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {localOnly && <AdminStatusBadge label="Local Only" variant="warning" />}
                    <AdminStatusBadge label={batch.status} variant={BATCH_STATUS_BADGE[batch.status]} />
                  </div>
                </div>

                {localOnly && (
                  <p className="rounded-[10px] border border-[#D5A52B]/40 bg-[#D5A52B]/10 px-3 py-2 text-xs text-[#07152C] dark:text-[#F0CB65]">
                    This batch exists only in local preview/settings and does not have a saved Supabase
                    batch UUID yet. Click Edit and save this batch to persist it to Supabase before assigning or enrolling students.
                  </p>
                )}

                <div className="grid grid-cols-2 gap-3 rounded-[10px] border border-[#E2E8F0] bg-[#F5F7FA] p-3 text-xs dark:border-white/10 dark:bg-[#07152C]">
                  <div>
                    <p className="text-[#64748B] dark:text-[#A3B4CC]">Assigned Coach</p>
                    <p className="font-semibold text-[#07152C] dark:text-white">
                      {batch.coachName}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748B] dark:text-[#A3B4CC]">Session Timing</p>
                    <p className="font-semibold text-[#07152C] dark:text-white">
                      {batch.timingPlaceholder}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#07152C] dark:text-[#E2E8F0]">
                      Capacity Utilization
                    </span>
                    <span className="font-mono font-bold text-[#07152C] dark:text-[#D5A52B] tabular-nums">
                      {assignedIds.length} / {batch.capacity} ({fillPct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#07152C]">
                    <div
                      className="h-full bg-[#D5A52B]"
                      style={{ width: `${fillPct === 0 ? 0 : Math.max(4, fillPct)}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E2E8F0] pt-3 dark:border-white/10">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={localOnly}
                    title={localOnly ? 'Edit and save this batch to Supabase first' : undefined}
                    onClick={() => openStudentAssignment(batch)}
                  >
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Assign Students</span>
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => openEdit(batch)}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </Button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(batch)}
                    aria-label={`Delete ${batch.name}`}
                    className="inline-flex h-10 items-center justify-center rounded-[10px] border border-[#C8202B]/30 px-3 text-xs font-semibold text-[#C8202B] hover:bg-[#C8202B]/10 dark:border-[#F87171]/35 dark:text-[#FCA5A5] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <AdminModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Batch' : 'Create New Batch'}
      >
        <form onSubmit={(e) => void handleSaveBatch(e)} className="space-y-4">
          <Input
            label="Batch Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Evening Batting Group A"
            required
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Program Track"
              value={programTitle}
              onChange={(e) => setProgramTitle(e.target.value)}
              options={state.programs.map((p) => ({ value: p.title, label: p.title }))}
            />
            <Select
              label="Assigned Coach"
              value={coachId}
              onChange={(e) => setCoachId(e.target.value)}
              options={[
                { value: '', label: 'To Be Assigned' },
                ...state.coaches.map((c) => ({ value: c.id, label: c.fullName })),
              ]}
            />
            <Input
              label="Max Capacity"
              type="number"
              min={1}
              max={60}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
            />
            <Select
              label="Batch Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as BatchStatus)}
              options={[
                { value: 'Open', label: 'Open' },
                { value: 'Upcoming', label: 'Upcoming' },
                { value: 'Full', label: 'Full' },
                { value: 'Archived', label: 'Archived' },
              ]}
            />
          </div>
          <Input
            label="Training Timing"
            value={timingPlaceholder}
            onChange={(e) => setTimingPlaceholder(e.target.value)}
            placeholder="e.g. Mon, Wed, Fri · 6:00 PM – 8:00 PM"
          />
          {formError && (
            <p role="alert" className="text-xs font-semibold text-[#C8202B] dark:text-[#FCA5A5]">
              {formError}
            </p>
          )}
          <div className="flex justify-end gap-3 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
            <Button type="button" variant="outline" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
              {isSaving ? 'Saving...' : editing ? 'Save Batch' : 'Create Batch'}
            </Button>
          </div>
        </form>
      </AdminModal>

      <AdminModal
        open={Boolean(assigningBatch)}
        onClose={() => setAssigningBatch(null)}
        title={`Assign Students — ${assigningBatch?.name ?? ''}`}
        maxWidth="md"
      >
        <div className="space-y-4">
          {state.students.length === 0 ? (
            <p className="text-xs text-[#64748B] dark:text-[#A3B4CC] py-4 text-center">
              No student records exist yet. Add students in Student Management first.
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {state.students.map((stu) => {
                const checked = selectedStudentIds.includes(stu.id);
                return (
                  <label
                    key={stu.id}
                    className="flex items-center justify-between rounded-[10px] border border-[#E2E8F0] bg-[#F5F7FA] px-3.5 py-2.5 text-xs dark:border-white/10 dark:bg-[#07152C] cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedStudentIds((prev) =>
                            checked ? prev.filter((id) => id !== stu.id) : [...prev, stu.id],
                          )
                        }
                        className="h-4 w-4 accent-[#D5A52B]"
                      />
                      <span>
                        <strong className="block text-[#07152C] dark:text-white">
                          {stu.fullName}
                        </strong>
                        <span className="text-[#64748B] dark:text-[#A3B4CC]">
                          {stu.studentCode} · {stu.program}
                        </span>
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          )}
          {assignError && (
            <p role="alert" className="text-xs font-semibold text-[#C8202B] dark:text-[#FCA5A5]">
              {assignError}
            </p>
          )}
          <div className="flex justify-end gap-3 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAssigningBatch(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={isSaving}
              onClick={() => void handleSaveAssignedStudents()}
            >
              {isSaving ? 'Saving...' : 'Save Roster Assignment'}
            </Button>
          </div>
        </div>
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return true;
          const target = deleteTarget;
          const res = await removeBatch(target.id);
          if (!res.ok) {
            showToast('Delete Failed', res.error ?? 'Could not remove batch.', 'warning');
            return false;
          }
          showToast(
            'Batch Deleted',
            res.localOnly
              ? `${target.name} removed locally (Local Preview Mode).`
              : `${target.name} removed from Supabase.`,
            'warning',
          );
          return true;
        }}
        title="Delete Training Batch"
        message={`Delete batch "${deleteTarget?.name ?? ''}"? Enrolled student records will remain intact.`}
        confirmLabel="Delete Batch"
        tone="danger"
      />
    </div>
  );
}
