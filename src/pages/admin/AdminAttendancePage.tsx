import { useMemo, useState } from 'react';
import { Check, ClipboardCheck } from 'lucide-react';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import type { AdminAttendanceLog, AttendanceMark } from '@/src/types/admin';
import { AdminDonutBreakdown } from '@/src/components/admin/AdminCharts';
import { AdminEmptyState, AdminPageHeader } from '@/src/components/admin/AdminPrimitives';
import { useAdminToast } from '@/src/components/admin/AdminToastContext';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Select } from '@/src/components/ui/Select';

export function AdminAttendancePage() {
  useDocumentTitle('Attendance Management');
  const { showToast } = useAdminToast();
  const { state, persistCmsUpdate } = useAcademyState();

  const [selectedBatchId, setSelectedBatchId] = useState(state.batches[0]?.id ?? 'all');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [marks, setMarks] = useState<Record<string, AttendanceMark>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const activeBatch = state.batches.find((b) => b.id === selectedBatchId);

  const batchRoster = useMemo(() => {
    if (selectedBatchId === 'all' || !selectedBatchId) return state.students;
    return state.students.filter((s) => s.batchId === selectedBatchId);
  }, [state.students, selectedBatchId]);

  const summary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    batchRoster.forEach((stu) => {
      const m = marks[stu.id] ?? 'Present';
      if (m === 'Present') present += 1;
      else if (m === 'Absent') absent += 1;
      else late += 1;
    });
    return { present, absent, late };
  }, [batchRoster, marks]);

  async function handleSaveAttendance() {
    if (batchRoster.length === 0) return;
    setSaveError(null);
    setIsSaving(true);
    try {
      const summaryText = `${summary.present} Present · ${summary.absent} Absent · ${summary.late} Late`;
      const nextLog: AdminAttendanceLog = {
        id: `att-${Date.now()}`,
        date: selectedDate,
        batchId: selectedBatchId,
        batchName: activeBatch?.name ?? 'All Enrolled Students',
        summary: summaryText,
      };
      const res = await persistCmsUpdate((prev) => ({
        ...prev,
        attendanceLogs: [nextLog, ...prev.attendanceLogs],
      }));
      if (!res.ok) {
        const msg = res.error ?? 'Failed to save attendance sheet to Supabase.';
        setSaveError(msg);
        showToast('Save Failed', msg, 'warning');
        return;
      }
      showToast(
        'Attendance Logged',
        res.localOnly
          ? `Session sheet saved locally for ${selectedDate} (Local Preview Mode).`
          : `Session sheet saved to Supabase for ${selectedDate}.`,
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Attendance Management"
        description="Mark session attendance for enrolled athletes by batch and training date."
        actions={
          batchRoster.length > 0 ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={isSaving}
              onClick={() => void handleSaveAttendance()}
            >
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              <span>{isSaving ? 'Saving...' : 'Save Attendance Sheet'}</span>
            </Button>
          ) : undefined
        }
      />

      {saveError && (
        <p role="alert" className="text-xs font-semibold text-[#C8202B] dark:text-[#FCA5A5]">
          {saveError}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <Card padding="md" className="lg:col-span-8 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Filter by Batch"
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value)}
              options={[
                { value: 'all', label: 'All Enrolled Students' },
                ...state.batches.map((b) => ({ value: b.id, label: b.name })),
              ]}
            />
            <Input
              label="Training Date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>

          <div className="overflow-hidden rounded-[12px] border border-[#E2E8F0] dark:border-white/10">
            {batchRoster.length === 0 ? (
              <AdminEmptyState
                title="No students available for this batch"
                description="Add students or assign them to this batch in Student Management to take session attendance."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F5F7FA] text-[#64748B] dark:bg-[#07152C] dark:text-[#A3B4CC]">
                    <tr className="border-b border-[#E2E8F0] dark:border-white/10">
                      <th className="px-4 py-3 font-semibold">Student</th>
                      <th className="px-4 py-3 font-semibold">Program</th>
                      <th className="px-4 py-3 font-semibold text-right">Mark Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] bg-white dark:divide-white/10 dark:bg-[#0F213B]">
                    {batchRoster.map((stu) => {
                      const currentMark = marks[stu.id] ?? 'Present';
                      return (
                        <tr
                          key={stu.id}
                          className="hover:bg-[#F5F7FA]/60 dark:hover:bg-[#162B4D]/60"
                        >
                          <td className="px-4 py-3">
                            <p className="font-bold text-[#07152C] dark:text-white">
                              {stu.fullName}
                            </p>
                            <p className="font-mono text-[11px] text-[#64748B] dark:text-[#A3B4CC]">
                              {stu.studentCode}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-[#64748B] dark:text-[#A3B4CC]">
                            {stu.program}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex rounded-[10px] border border-[#E2E8F0] bg-[#F5F7FA] p-1 gap-1 dark:border-white/15 dark:bg-[#07152C]">
                              {(['Present', 'Late', 'Absent'] as AttendanceMark[]).map((option) => {
                                const selected = currentMark === option;
                                const activeStyle =
                                  option === 'Present'
                                    ? 'bg-[#07152C] text-[#D5A52B] dark:bg-[#162B4D]'
                                    : option === 'Late'
                                      ? 'bg-[#D5A52B] text-[#050D1B]'
                                      : 'bg-[#C8202B] text-white';

                                return (
                                  <button
                                    key={option}
                                    type="button"
                                    onClick={() =>
                                      setMarks((prev) => ({ ...prev, [stu.id]: option }))
                                    }
                                    className={`inline-flex items-center gap-1 rounded-[7px] px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                                      selected
                                        ? activeStyle
                                        : 'text-[#64748B] hover:text-[#07152C] dark:text-[#A3B4CC] dark:hover:text-white'
                                    }`}
                                  >
                                    {selected && <Check className="h-3 w-3" aria-hidden="true" />}
                                    <span>{option}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Card>

        <div className="lg:col-span-4 space-y-5">
          <Card padding="md" className="space-y-4">
            <h2 className="text-base font-bold text-[#07152C] dark:text-white">Session Summary</h2>
            <AdminDonutBreakdown
              segments={[
                { label: 'Present', count: summary.present, color: '#60A5FA' },
                { label: 'Late', count: summary.late, color: '#D5A52B' },
                { label: 'Absent', count: summary.absent, color: '#C8202B' },
              ]}
            />
          </Card>

          <Card padding="md" className="space-y-3">
            <h2 className="text-base font-bold text-[#07152C] dark:text-white">
              Saved Attendance Sheets
            </h2>
            {state.attendanceLogs.length === 0 ? (
              <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">
                No sheets logged yet.
              </p>
            ) : (
              <div className="space-y-2">
                {state.attendanceLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-[10px] border border-[#E2E8F0] bg-[#F5F7FA] p-3 text-xs space-y-0.5 dark:border-white/10 dark:bg-[#07152C]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#07152C] dark:text-white">
                        {entry.batchName}
                      </span>
                      <span className="font-mono text-[11px] text-[#64748B] dark:text-[#A3B4CC] tabular-nums">
                        {entry.date}
                      </span>
                    </div>
                    <p className="text-[#64748B] dark:text-[#A3B4CC]">{entry.summary}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
