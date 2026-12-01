import { useMemo, useState, type FormEvent } from 'react';
import { Copy, CreditCard, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useAdminAuth } from '@/src/context/AdminAuthContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import type {
  AdminFeePackage,
  AdminFeeRecord,
  FeePackageStatus,
  FeePaymentStatus,
} from '@/src/types/admin';
import { AdminDonutBreakdown } from '@/src/components/admin/AdminCharts';
import {
  AdminConfirmDialog,
  AdminEmptyState,
  AdminModal,
  AdminPageHeader,
  AdminStatCard,
  AdminStatusBadge,
} from '@/src/components/admin/AdminPrimitives';
import { containsUnsafeHtml } from '@/src/utils/validation';
import { useAdminToast } from '@/src/components/admin/AdminToastContext';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Select } from '@/src/components/ui/Select';
import { Textarea } from '@/src/components/ui/Textarea';

const FEE_BADGE: Record<FeePaymentStatus, 'success' | 'warning' | 'danger'> = {
  Paid: 'success',
  Pending: 'warning',
  Overdue: 'danger',
};

export function AdminFeesPage() {
  useDocumentTitle('Fees Management');
  const { showToast } = useAdminToast();
  const { isAuthenticated, isSupabaseMode, user } = useAdminAuth();
  const isVerifiedAdmin =
    isAuthenticated && (!isSupabaseMode || user?.authSource === 'supabase');

  const {
    state,
    saveFeePackage,
    removeFeePackage,
    saveFeeRecord,
    removeFeeRecord,
    logFeePayment,
    clearPaymentHistory,
  } = useAcademyState();

  const [statusFilter, setStatusFilter] = useState<'All' | FeePaymentStatus | 'To be confirmed'>('All');
  const [packageModalOpen, setPackageModalOpen] = useState(false);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [deletePkgTarget, setDeletePkgTarget] = useState<AdminFeePackage | null>(null);
  const [deleteRecordTarget, setDeleteRecordTarget] = useState<AdminFeeRecord | null>(null);
  const [deleteRecordError, setDeleteRecordError] = useState<string | null>(null);
  const [deleteRecordSql, setDeleteRecordSql] = useState<string | null>(null);
  const [isDeletingRecord, setIsDeletingRecord] = useState(false);
  const [clearHistoryModalOpen, setClearHistoryModalOpen] = useState(false);
  const [clearHistoryError, setClearHistoryError] = useState<string | null>(null);
  const [clearHistorySql, setClearHistorySql] = useState<string | null>(null);
  const [isClearingHistory, setIsClearingHistory] = useState(false);
  const [copiedSqlKey, setCopiedSqlKey] = useState<'delete' | 'clear' | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Fee Package Form
  const [editingPackage, setEditingPackage] = useState<AdminFeePackage | null>(null);
  const [pkgName, setPkgName] = useState('');
  const [pkgScope, setPkgScope] = useState('');
  const [pkgCycle, setPkgCycle] = useState('');
  const [pkgAmount, setPkgAmount] = useState('');
  const [pkgStatus, setPkgStatus] = useState<FeePackageStatus | ''>('Active');
  const [pkgError, setPkgError] = useState<string | null>(null);

  // New Invoice Record Form
  const [invStudentName, setInvStudentName] = useState('');
  const [invProgram, setInvProgram] = useState(state.programs[0]?.title ?? '');
  const [invPackageName, setInvPackageName] = useState('');
  const [invAmount, setInvAmount] = useState('');
  const [invDueDate, setInvDueDate] = useState('');
  const [invStatus, setInvStatus] = useState<FeePaymentStatus>('Pending');
  const [invError, setInvError] = useState<string | null>(null);

  // Edit Fee Record Form
  const [editingRecord, setEditingRecord] = useState<AdminFeeRecord | null>(null);
  const [editInvoiceCode, setEditInvoiceCode] = useState('');
  const [editProgram, setEditProgram] = useState('');
  const [editPackageName, setEditPackageName] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editStatus, setEditStatus] = useState<FeePaymentStatus | ''>('Pending');
  const [editLastPaymentNote, setEditLastPaymentNote] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [paidConfirmOpen, setPaidConfirmOpen] = useState(false);

  // Payment Entry Form
  const [selectedRecordId, setSelectedRecordId] = useState('');
  const [amountNote, setAmountNote] = useState('');
  const [methodNote, setMethodNote] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [payError, setPayError] = useState<string | null>(null);

  const counts = useMemo(() => {
    return {
      paid: state.feeRecords.filter((r) => r.status === 'Paid').length,
      pending: state.feeRecords.filter((r) => r.status === 'Pending').length,
      overdue: state.feeRecords.filter((r) => r.status === 'Overdue').length,
      unconfirmed: state.feeRecords.filter((r) => r.status === null).length,
    };
  }, [state.feeRecords]);

  const filteredRecords = useMemo(() => {
    if (statusFilter === 'All') return state.feeRecords;
    if (statusFilter === 'To be confirmed') {
      return state.feeRecords.filter((r) => r.status === null);
    }
    return state.feeRecords.filter((r) => r.status === statusFilter);
  }, [state.feeRecords, statusFilter]);

  const editProgramOptions = useMemo(() => {
    const titles = state.programs.map((p) => p.title);
    if (editProgram && !titles.includes(editProgram)) {
      return [editProgram, ...titles];
    }
    return titles;
  }, [state.programs, editProgram]);

  function openCreatePackage() {
    setEditingPackage(null);
    setPkgName('');
    setPkgScope(state.programs[0]?.title ?? '');
    setPkgCycle('');
    setPkgAmount('');
    setPkgStatus('Active');
    setPkgError(null);
    setPackageModalOpen(true);
  }

  function openEditPackage(pkg: AdminFeePackage) {
    setEditingPackage(pkg);
    setPkgName(pkg.name === 'To be confirmed' ? '' : pkg.name);
    setPkgScope(pkg.programScope);
    setPkgCycle(pkg.billingCycle);
    setPkgAmount(pkg.amountPlaceholder);
    setPkgStatus(pkg.status ?? '');
    setPkgError(null);
    setPackageModalOpen(true);
  }

  async function handleSavePackage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pkgName.trim()) {
      setPkgError('Package title is required.');
      return;
    }
    if (!editingPackage && !pkgAmount.trim()) {
      setPkgError('Package title and fee amount are required.');
      return;
    }
    if (!editingPackage && !pkgStatus) {
      setPkgError('Please select a package status.');
      return;
    }
    if (containsUnsafeHtml([pkgName, pkgScope, pkgCycle, pkgAmount])) {
      setPkgError('HTML tags (< or >) are not permitted.');
      return;
    }
    setPkgError(null);
    setIsSaving(true);
    try {
      const resolvedStatus: FeePackageStatus | null =
        pkgStatus === 'Active' || pkgStatus === 'Draft' ? pkgStatus : null;
      const res = await saveFeePackage(
        {
          name: pkgName.trim(),
          programScope: pkgScope.trim(),
          billingCycle: pkgCycle.trim(),
          amountPlaceholder: pkgAmount.trim(),
          status: resolvedStatus,
        },
        editingPackage?.id,
      );
      if (!res.ok || !res.data) {
        setPkgError(res.error ?? 'Failed to save fee package.');
        return;
      }
      showToast(
        editingPackage ? 'Fee Package Updated' : 'Fee Package Created',
        res.localOnly
          ? `${res.data.name} saved locally (Local Preview Mode).`
          : `${res.data.name} saved to Supabase.`,
      );
      setEditingPackage(null);
      setPkgName('');
      setPkgAmount('');
      setPackageModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCreateInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!invStudentName.trim() || !invAmount.trim()) {
      setInvError('Student full name and invoice amount are required.');
      return;
    }
    if (containsUnsafeHtml([invStudentName, invProgram, invPackageName, invAmount, invDueDate])) {
      setInvError('HTML tags (< or >) are not permitted.');
      return;
    }
    setInvError(null);
    setIsSaving(true);
    try {
      const nextNum =
        state.feeRecords.reduce((maxNum, rec) => {
          const match = /^INV-(\d+)$/i.exec(rec.invoiceCode.trim());
          const n = match ? Number(match[1]) : 0;
          return Number.isFinite(n) && n > maxNum ? n : maxNum;
        }, state.feeRecords.length) + 1;
      const invoiceCode = `INV-${String(nextNum).padStart(4, '0')}`;
      const res = await saveFeeRecord({
        invoiceCode,
        studentName: invStudentName.trim(),
        program: invProgram.trim(),
        packageName: invPackageName.trim(),
        amountPlaceholder: invAmount.trim(),
        dueDateLabel: invDueDate.trim(),
        status: invStatus,
        lastPaymentNote: '',
      });
      if (!res.ok || !res.data) {
        setInvError(res.error ?? 'Failed to create student invoice.');
        return;
      }
      showToast(
        'Invoice Created',
        res.localOnly
          ? `${res.data.invoiceCode} added locally for ${res.data.studentName} (Local Preview Mode).`
          : `${res.data.invoiceCode} saved to Supabase for ${res.data.studentName}.`,
      );
      setInvStudentName('');
      setInvPackageName('');
      setInvAmount('');
      setInvDueDate('');
      setInvStatus('Pending');
      setInvoiceModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  }

  function openEditRecord(rec: AdminFeeRecord) {
    setEditingRecord(rec);
    setEditInvoiceCode(rec.invoiceCode);
    setEditProgram(rec.program);
    setEditPackageName(rec.packageName);
    setEditAmount(rec.amountPlaceholder);
    setEditDueDate(rec.dueDateLabel);
    setEditStatus(rec.status ?? '');
    setEditLastPaymentNote(rec.lastPaymentNote);
    setEditError(null);
    setPaidConfirmOpen(false);
  }

  async function commitEditFeeRecord(): Promise<boolean> {
    if (!editingRecord) return true;
    setEditError(null);
    setIsSaving(true);
    try {
      const nextInvoiceCode = editingRecord.invoiceCode.trim()
        ? editingRecord.invoiceCode
        : editInvoiceCode.trim();
      const resolvedStatus: FeePaymentStatus | null =
        editStatus === 'Paid' || editStatus === 'Pending' || editStatus === 'Overdue'
          ? editStatus
          : null;
      const res = await saveFeeRecord(
        {
          invoiceCode: nextInvoiceCode,
          studentName: editingRecord.studentName,
          program: editProgram.trim(),
          packageName: editPackageName.trim(),
          amountPlaceholder: editAmount.trim(),
          dueDateLabel: editDueDate.trim(),
          status: resolvedStatus,
          lastPaymentNote: editLastPaymentNote.trim(),
        },
        editingRecord.id,
      );

      if (!res.ok) {
        setEditError(res.error ?? 'Failed to update fee record.');
        return false;
      }

      showToast(
        'Fee Record Updated',
        res.localOnly
          ? `${nextInvoiceCode || editingRecord.studentName} updated locally (Local Preview Mode).`
          : `${nextInvoiceCode || editingRecord.studentName} saved to Supabase.`,
      );
      setEditingRecord(null);
      return true;
    } finally {
      setIsSaving(false);
    }
  }

  async function handleEditSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingRecord) return;

    if (
      containsUnsafeHtml([
        editInvoiceCode,
        editProgram,
        editPackageName,
        editAmount,
        editDueDate,
        editLastPaymentNote,
      ])
    ) {
      setEditError('HTML tags (< or >) are not permitted.');
      return;
    }
    setEditError(null);

    if (editingRecord.status === 'Paid') {
      setPaidConfirmOpen(true);
      return;
    }

    await commitEditFeeRecord();
  }

  async function handleRecordPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = state.feeRecords.find((r) => r.id === selectedRecordId);
    if (!target) {
      setPayError('Please select a valid invoice record.');
      return;
    }
    if (!amountNote.trim() || !methodNote.trim()) {
      setPayError('Payment amount and method are required.');
      return;
    }
    if (containsUnsafeHtml([amountNote, methodNote, paymentNotes])) {
      setPayError('HTML tags (< or >) are not permitted.');
      return;
    }
    setPayError(null);
    setIsSaving(true);
    try {
      const res = await logFeePayment(
        target.id,
        amountNote.trim(),
        methodNote.trim(),
        paymentNotes.trim(),
      );
      if (!res.ok) {
        setPayError(res.error ?? 'Failed to record fee payment.');
        return;
      }
      showToast(
        'Payment Logged',
        res.localOnly
          ? `${target.invoiceCode} marked Paid locally (Local Preview Mode).`
          : `${target.invoiceCode} payment saved to Supabase.`,
      );
      setPaymentModalOpen(false);
      setPaymentNotes('');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDeletePackage(): Promise<boolean> {
    if (!deletePkgTarget) return true;
    const target = deletePkgTarget;
    const res = await removeFeePackage(target.id);
    if (!res.ok) {
      showToast('Delete Failed', res.error ?? 'Could not remove fee package.', 'warning');
      return false;
    }
    showToast(
      'Fee Package Deleted',
      res.localOnly
        ? `${target.name} removed locally (Local Preview Mode).`
        : `${target.name} removed from Supabase.`,
      'warning',
    );
    return true;
  }

  async function handleConfirmDeleteFeeRecord() {
    if (!deleteRecordTarget) return;
    if (!isVerifiedAdmin) {
      setDeleteRecordError('Verified administrator authentication is required to delete fee records.');
      return;
    }
    const target = deleteRecordTarget;
    setDeleteRecordError(null);
    setDeleteRecordSql(null);
    setIsDeletingRecord(true);
    try {
      const res = await removeFeeRecord(target.id);
      if (!res.ok) {
        setDeleteRecordError(res.error ?? 'Failed to delete fee record in Supabase.');
        setDeleteRecordSql(res.suggestedSql ?? null);
        return;
      }
      if (editingRecord?.id === target.id) {
        setEditingRecord(null);
      }
      setDeleteRecordTarget(null);
      showToast(
        'Fee Record Deleted',
        res.localOnly
          ? `${target.invoiceCode || target.studentName} deleted locally (Local Preview Mode).`
          : `${target.invoiceCode || target.studentName} deleted from Supabase.`,
        'warning',
      );
    } finally {
      setIsDeletingRecord(false);
    }
  }

  async function handleConfirmClearPaymentHistory() {
    if (!isVerifiedAdmin) {
      setClearHistoryError('Verified administrator authentication is required to clear payment history.');
      return;
    }
    const expectedCount = state.paymentHistory.length;
    if (expectedCount === 0) {
      setClearHistoryModalOpen(false);
      return;
    }
    setClearHistoryError(null);
    setClearHistorySql(null);
    setIsClearingHistory(true);
    try {
      const res = await clearPaymentHistory();
      if (!res.ok) {
        setClearHistoryError(res.error ?? 'Failed to clear payment history in Supabase.');
        setClearHistorySql(res.suggestedSql ?? null);
        return;
      }
      const removedCount = res.data?.deletedCount ?? expectedCount;
      setClearHistoryModalOpen(false);
      showToast(
        'Payment History Cleared',
        res.localOnly
          ? `Removed ${removedCount} payment history ${removedCount === 1 ? 'entry' : 'entries'} locally (Local Preview Mode).`
          : `Cleared ${removedCount} payment history ${removedCount === 1 ? 'entry' : 'entries'} from Supabase.`,
        'warning',
      );
    } finally {
      setIsClearingHistory(false);
    }
  }

  async function handleCopySql(sql: string, key: 'delete' | 'clear') {
    try {
      await navigator.clipboard.writeText(sql);
      setCopiedSqlKey(key);
      window.setTimeout(() => {
        setCopiedSqlKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      // Clipboard API unavailable in restricted browser context
    }
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Fees & Payments Management"
        description="Manage published academy fee packages, student fee invoices, and payment history."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openCreatePackage}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Fee Package</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setInvError(null);
                setInvStatus('Pending');
                setInvoiceModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Invoice</span>
            </Button>
            {state.feeRecords.length > 0 && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  setPayError(null);
                  setSelectedRecordId(state.feeRecords[0]?.id ?? '');
                  setAmountNote(state.feeRecords[0]?.amountPlaceholder ?? '');
                  setMethodNote('');
                  setPaymentModalOpen(true);
                }}
              >
                <CreditCard className="h-4 w-4" aria-hidden="true" />
                <span>Log Payment</span>
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <AdminStatCard
          label="Paid Invoices"
          value={counts.paid}
          hint="Invoices settled"
          icon={CreditCard}
          tone="gold"
        />
        <AdminStatCard
          label="Pending Invoices"
          value={counts.pending}
          hint="Awaiting settlement"
          icon={CreditCard}
        />
        <AdminStatCard
          label="Overdue Invoices"
          value={counts.overdue}
          hint="Requires follow-up"
          icon={CreditCard}
          tone={counts.overdue > 0 ? 'red' : 'default'}
        />
      </div>

      {state.feeRecords.length > 0 && (
        <Card padding="md" className="space-y-4">
          <h2 className="text-base font-bold text-[#07152C] dark:text-white">
            Fee Status Distribution
          </h2>
          <AdminDonutBreakdown
            segments={[
              { label: 'Paid', count: counts.paid, color: '#D5A52B' },
              { label: 'Pending', count: counts.pending, color: '#60A5FA' },
              { label: 'Overdue', count: counts.overdue, color: '#C8202B' },
            ]}
          />
        </Card>
      )}

      {/* Fee Packages */}
      <Card padding="md" className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#07152C] dark:text-white">Fee Packages</h2>
          <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">
            Enable &ldquo;Display Official Fee Packages on Public Website&rdquo; in Settings once approved packages are ready.
          </p>
        </div>
        {state.feePackages.length === 0 ? (
          <AdminEmptyState
            title="No fee packages configured"
            description="Add an official fee package once pricing and billing cycles are finalized."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 items-start">
            {state.feePackages.map((pkg) => (
              <div
                key={pkg.id}
                className="rounded-[12px] border border-[#E2E8F0] bg-[#F5F7FA] p-4 space-y-2 text-xs dark:border-white/10 dark:bg-[#07152C]"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 break-words font-bold text-[#07152C] dark:text-white">
                    {pkg.name || 'To be confirmed'}
                  </p>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <AdminStatusBadge
                      label={pkg.status ?? 'To be confirmed'}
                      variant={
                        pkg.status === 'Active'
                          ? 'success'
                          : pkg.status === 'Draft'
                            ? 'neutral'
                            : 'warning'
                      }
                    />
                    <button
                      type="button"
                      onClick={() => openEditPackage(pkg)}
                      aria-label={`Edit ${pkg.name}`}
                      className="text-[#64748B] hover:text-[#07152C] dark:text-[#A3B4CC] dark:hover:text-white cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletePkgTarget(pkg)}
                      aria-label={`Remove ${pkg.name}`}
                      className="text-[#C8202B]/75 hover:text-[#C8202B] dark:text-[#FCA5A5]/80 dark:hover:text-[#FCA5A5] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <p className="text-[#64748B] dark:text-[#A3B4CC]">
                  {pkg.programScope || 'To be confirmed'}
                </p>
                <p className="font-semibold text-[#07152C] dark:text-[#E2E8F0]">
                  {pkg.billingCycle || 'To be confirmed'}
                </p>
                <p className="font-mono text-xs font-bold text-[#07152C] dark:text-[#D5A52B]">
                  {pkg.amountPlaceholder || 'To be confirmed'}
                </p>
                <p className="text-[11px] text-[#64748B]/85 dark:text-[#8499B8]">
                  Created: {pkg.createdLabel || 'To be confirmed'}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Student Fee Records */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#07152C] dark:text-white">Student Fee Records</h2>
          <div className="flex flex-wrap gap-2">
            {(
              [
                'All',
                'Paid',
                'Pending',
                'Overdue',
                ...(counts.unconfirmed > 0 ? (['To be confirmed'] as const) : []),
              ] as const
            ).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-[10px] border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  statusFilter === st
                    ? 'border-[#07152C] bg-[#07152C] text-white dark:border-[#D5A52B] dark:bg-[#D5A52B] dark:text-[#050D1B]'
                    : 'border-[#E2E8F0] bg-[#F5F7FA] text-[#07152C] dark:border-white/15 dark:bg-[#162B4D] dark:text-[#E2E8F0]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <AdminEmptyState
            title="No student fee records"
            description="Create a student invoice above to start tracking monthly or program fee status."
          />
        ) : (
          <div className="overflow-x-auto rounded-[12px] border border-[#E2E8F0] dark:border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FA] text-[#64748B] dark:bg-[#07152C] dark:text-[#A3B4CC]">
                <tr className="border-b border-[#E2E8F0] dark:border-white/10">
                  <th className="px-4 py-3 font-semibold">Invoice</th>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Package</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] bg-white dark:divide-white/10 dark:bg-[#0F213B]">
                {filteredRecords.map((rec) => (
                  <tr
                    key={rec.id}
                    className="hover:bg-[#F5F7FA]/60 dark:hover:bg-[#162B4D]/60"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-[#07152C] dark:text-[#D5A52B] whitespace-nowrap">
                      {rec.invoiceCode || 'To be confirmed'}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#07152C] dark:text-white">
                        {rec.studentName || 'To be confirmed'}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#A3B4CC]">
                        {rec.program || 'To be confirmed'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-[#64748B] dark:text-[#A3B4CC]">
                      <p>{rec.packageName || 'To be confirmed'}</p>
                      <p className="text-[11px] text-[#64748B]/85 dark:text-[#8499B8]">
                        Due: {rec.dueDateLabel || 'To be confirmed'}
                      </p>
                      <p className="text-[11px] text-[#64748B]/85 dark:text-[#8499B8]">
                        Created: {rec.createdLabel || 'To be confirmed'}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#07152C] dark:text-white">
                      {rec.amountPlaceholder || 'To be confirmed'}
                    </td>
                    <td className="px-4 py-3">
                      <AdminStatusBadge
                        label={rec.status ?? 'To be confirmed'}
                        variant={rec.status ? FEE_BADGE[rec.status] : 'warning'}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditRecord(rec)}
                          aria-label={`Edit invoice ${rec.invoiceCode || rec.studentName}`}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </Button>
                        {isVerifiedAdmin && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setDeleteRecordTarget(rec);
                              setDeleteRecordError(null);
                              setDeleteRecordSql(null);
                            }}
                            aria-label={`Delete Fee Record ${rec.invoiceCode || rec.studentName}`}
                            className="border-[#C8202B]/35 text-[#C8202B] hover:bg-[#C8202B]/10 dark:border-[#F87171]/40 dark:text-[#FCA5A5] dark:hover:bg-[#C8202B]/20"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Delete Fee Record</span>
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
      </Card>

      {/* Payment History */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#07152C] dark:text-white">Payment History Log</h2>
            <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">
              {state.paymentHistory.length}{' '}
              {state.paymentHistory.length === 1 ? 'entry' : 'entries'} recorded
            </p>
          </div>
          {isVerifiedAdmin && state.paymentHistory.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setClearHistoryError(null);
                setClearHistorySql(null);
                setClearHistoryModalOpen(true);
              }}
              className="border-[#C8202B]/35 text-[#C8202B] hover:bg-[#C8202B]/10 dark:border-[#F87171]/40 dark:text-[#FCA5A5] dark:hover:bg-[#C8202B]/20"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear History</span>
            </Button>
          )}
        </div>
        {state.paymentHistory.length === 0 ? (
          <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">No payments recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {state.paymentHistory.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#E2E8F0] bg-[#F5F7FA] px-4 py-3 text-xs dark:border-white/10 dark:bg-[#07152C]"
              >
                <div>
                  <p className="font-bold text-[#07152C] dark:text-white">
                    {item.invoiceCode || 'To be confirmed'} · {item.studentName || 'To be confirmed'}
                  </p>
                  <p className="text-[#64748B] dark:text-[#A3B4CC]">
                    {item.methodPlaceholder || 'To be confirmed'}
                    {item.notes ? ` — ${item.notes}` : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono font-semibold text-[#07152C] dark:text-[#D5A52B]">
                    {item.amountPlaceholder || 'To be confirmed'}
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-[#A3B4CC]">
                    {item.recordedLabel || 'To be confirmed'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Modals */}
      <AdminModal
        open={packageModalOpen}
        onClose={() => {
          setPackageModalOpen(false);
          setEditingPackage(null);
        }}
        title={editingPackage ? 'Edit Fee Package' : 'Add Fee Package'}
        maxWidth="md"
      >
        <form onSubmit={(e) => void handleSavePackage(e)} className="space-y-4">
          <Input
            label="Package Title"
            value={pkgName}
            onChange={(e) => setPkgName(e.target.value)}
            placeholder="To be confirmed"
            required
          />
          <Input
            label="Included Track / Scope"
            value={pkgScope}
            onChange={(e) => setPkgScope(e.target.value)}
            placeholder="To be confirmed"
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Billing Cycle"
              value={pkgCycle}
              onChange={(e) => setPkgCycle(e.target.value)}
              placeholder="To be confirmed"
            />
            <Input
              label="Fee Amount"
              value={pkgAmount}
              onChange={(e) => setPkgAmount(e.target.value)}
              placeholder="To be confirmed"
              required={!editingPackage}
            />
          </div>
          <Select
            label="Package Status"
            value={pkgStatus}
            onChange={(e) => setPkgStatus(e.target.value as FeePackageStatus | '')}
            options={[
              ...(editingPackage && (editingPackage.status === null || pkgStatus === '')
                ? [{ value: '', label: 'To be confirmed' }]
                : []),
              { value: 'Active', label: 'Active' },
              { value: 'Draft', label: 'Draft' },
            ]}
          />
          {pkgError && (
            <p role="alert" className="text-xs font-semibold text-[#C8202B] dark:text-[#FCA5A5]">
              {pkgError}
            </p>
          )}
          <div className="flex justify-end gap-3 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setPackageModalOpen(false);
                setEditingPackage(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save Package'}
            </Button>
          </div>
        </form>
      </AdminModal>

      <AdminModal
        open={invoiceModalOpen}
        onClose={() => setInvoiceModalOpen(false)}
        title="Create Student Invoice"
        maxWidth="md"
      >
        <form onSubmit={(e) => void handleCreateInvoice(e)} className="space-y-4">
          <Input
            label="Student Full Name"
            value={invStudentName}
            onChange={(e) => setInvStudentName(e.target.value)}
            required
          />
          <Select
            label="Program Track"
            value={invProgram}
            onChange={(e) => setInvProgram(e.target.value)}
            options={[
              { value: '', label: 'To be confirmed' },
              ...state.programs.map((p) => ({ value: p.title, label: p.title })),
            ]}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Package Label"
              value={invPackageName}
              onChange={(e) => setInvPackageName(e.target.value)}
              placeholder="To be confirmed"
            />
            <Input
              label="Amount"
              value={invAmount}
              onChange={(e) => setInvAmount(e.target.value)}
              placeholder="e.g. PKR 5,000"
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Due Date"
              value={invDueDate}
              onChange={(e) => setInvDueDate(e.target.value)}
              placeholder="To be confirmed"
            />
            <Select
              label="Invoice Status"
              value={invStatus}
              onChange={(e) => setInvStatus(e.target.value as FeePaymentStatus)}
              options={[
                { value: 'Pending', label: 'Pending' },
                { value: 'Paid', label: 'Paid' },
                { value: 'Overdue', label: 'Overdue' },
              ]}
            />
          </div>
          {invError && (
            <p role="alert" className="text-xs font-semibold text-[#C8202B] dark:text-[#FCA5A5]">
              {invError}
            </p>
          )}
          <div className="flex justify-end gap-3 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
            <Button type="button" variant="outline" size="sm" onClick={() => setInvoiceModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Create Invoice'}
            </Button>
          </div>
        </form>
      </AdminModal>

      <AdminModal
        open={Boolean(editingRecord)}
        onClose={() => {
          if (!paidConfirmOpen && !isSaving) {
            setEditingRecord(null);
          }
        }}
        title={
          editingRecord
            ? `Edit Fee Record — ${editingRecord.invoiceCode || editingRecord.studentName}`
            : 'Edit Fee Record'
        }
        subtitle="Existing invoice codes and student names stay fixed to preserve billing traceability."
        maxWidth="md"
      >
        {editingRecord && (
          <form onSubmit={(e) => void handleEditSubmit(e)} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label={
                  editingRecord.invoiceCode.trim()
                    ? 'Invoice Code (Read-Only)'
                    : 'Invoice Code'
                }
                value={editingRecord.invoiceCode.trim() ? editingRecord.invoiceCode : editInvoiceCode}
                onChange={(e) => setEditInvoiceCode(e.target.value)}
                placeholder="To be confirmed"
                disabled={Boolean(editingRecord.invoiceCode.trim())}
                readOnly={Boolean(editingRecord.invoiceCode.trim())}
              />
              <Input
                label="Student Full Name (Read-Only)"
                value={editingRecord.studentName}
                disabled
                readOnly
              />
            </div>

            {editProgramOptions.length > 0 ? (
              <Select
                label="Program Track"
                value={editProgram}
                onChange={(e) => setEditProgram(e.target.value)}
                options={[
                  { value: '', label: 'To be confirmed' },
                  ...editProgramOptions.map((title) => ({ value: title, label: title })),
                ]}
              />
            ) : (
              <Input
                label="Program Track"
                value={editProgram}
                onChange={(e) => setEditProgram(e.target.value)}
                placeholder="To be confirmed"
              />
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Package Label"
                value={editPackageName}
                onChange={(e) => setEditPackageName(e.target.value)}
                placeholder="To be confirmed"
              />
              <Input
                label="Fee Amount"
                value={editAmount}
                onChange={(e) => setEditAmount(e.target.value)}
                placeholder="To be confirmed"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Invoice Status"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as FeePaymentStatus | '')}
                options={[
                  ...(editingRecord.status === null || editStatus === ''
                    ? [{ value: '', label: 'To be confirmed' }]
                    : []),
                  { value: 'Paid', label: 'Paid' },
                  { value: 'Pending', label: 'Pending' },
                  { value: 'Overdue', label: 'Overdue' },
                ]}
              />
              <Input
                label="Due Date"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
                placeholder="To be confirmed"
              />
            </div>

            <Textarea
              label="Payment / Billing Note"
              value={editLastPaymentNote}
              onChange={(e) => setEditLastPaymentNote(e.target.value)}
              placeholder="To be confirmed"
              rows={2}
            />

            {editingRecord.status === 'Paid' && (
              <p className="rounded-[10px] border border-[#D5A52B]/40 bg-[#D5A52B]/10 px-3 py-2 text-[11px] font-medium text-[#7A5908] dark:text-[#FDE68A]">
                This invoice is already marked Paid. Saving changes will ask for confirmation.
              </p>
            )}

            {editError && (
              <p role="alert" className="text-xs font-semibold text-[#C8202B] dark:text-[#FCA5A5]">
                {editError}
              </p>
            )}

            <div className="flex justify-end gap-3 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingRecord(null)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
                {isSaving ? 'Saving...' : 'Save Fee Record'}
              </Button>
            </div>
          </form>
        )}
      </AdminModal>

      <AdminModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        title="Log Fee Payment"
        maxWidth="md"
      >
        <form onSubmit={(e) => void handleRecordPayment(e)} className="space-y-4">
          <Select
            label="Select Invoice Record"
            value={selectedRecordId}
            onChange={(e) => setSelectedRecordId(e.target.value)}
            options={state.feeRecords.map((r) => ({
              value: r.id,
              label: `${r.invoiceCode || 'To be confirmed'} — ${r.studentName} (${r.status ?? 'To be confirmed'})`,
            }))}
          />
          <Input
            label="Amount Received"
            value={amountNote}
            onChange={(e) => setAmountNote(e.target.value)}
            placeholder="To be confirmed"
            required
          />
          <Input
            label="Payment Method"
            value={methodNote}
            onChange={(e) => setMethodNote(e.target.value)}
            placeholder="To be confirmed"
            required
          />
          <Textarea
            label="Receipt / Notes"
            value={paymentNotes}
            onChange={(e) => setPaymentNotes(e.target.value)}
            placeholder="Optional receipt notes"
          />
          {payError && (
            <p role="alert" className="text-xs font-semibold text-[#C8202B] dark:text-[#FCA5A5]">
              {payError}
            </p>
          )}
          <div className="flex justify-end gap-3 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPaymentModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save Payment'}
            </Button>
          </div>
        </form>
      </AdminModal>

      <AdminConfirmDialog
        open={paidConfirmOpen}
        onClose={() => setPaidConfirmOpen(false)}
        onConfirm={async () => {
          await commitEditFeeRecord();
        }}
        title="Confirm Changes to Paid Invoice"
        message={`Invoice ${editingRecord?.invoiceCode ?? ''} for ${editingRecord?.studentName ?? ''} is already marked Paid. Save these updates anyway?`}
        confirmLabel="Confirm & Save"
        tone="primary"
      />

      <AdminConfirmDialog
        open={Boolean(deletePkgTarget)}
        onClose={() => setDeletePkgTarget(null)}
        onConfirm={handleConfirmDeletePackage}
        title="Delete Fee Package"
        message={`Remove fee package "${deletePkgTarget?.name ?? ''}"? Existing student invoices will not be altered.`}
        confirmLabel="Delete Package"
        tone="danger"
      />

      <AdminModal
        open={Boolean(deleteRecordTarget)}
        onClose={() => {
          if (!isDeletingRecord) {
            setDeleteRecordTarget(null);
            setDeleteRecordError(null);
            setDeleteRecordSql(null);
          }
        }}
        title="Delete Fee Record"
        subtitle="Only this selected fee record will be permanently removed."
        maxWidth="md"
      >
        {deleteRecordTarget && (
          <div className="space-y-4">
            <div className="rounded-[12px] border border-[#E2E8F0] bg-[#F5F7FA] p-4 text-xs space-y-1.5 dark:border-white/10 dark:bg-[#07152C]">
              <p className="font-bold text-[#07152C] dark:text-white">
                {deleteRecordTarget.invoiceCode || 'To be confirmed'} —{' '}
                {deleteRecordTarget.studentName || 'To be confirmed'}
              </p>
              <p className="text-[#64748B] dark:text-[#A3B4CC]">
                Package: {deleteRecordTarget.packageName || 'To be confirmed'} · Amount:{' '}
                {deleteRecordTarget.amountPlaceholder || 'To be confirmed'} · Status:{' '}
                {deleteRecordTarget.status ?? 'To be confirmed'}
              </p>
            </div>

            <p className="text-xs leading-relaxed text-[#64748B] dark:text-[#A3B4CC]">
              Deleting this fee record will not remove the student profile, any fee package, or any
              payment history entries.
            </p>

            {deleteRecordError && (
              <div
                role="alert"
                className="rounded-[10px] border border-[#C8202B]/35 bg-[#C8202B]/10 p-3 text-xs font-medium text-[#C8202B] dark:border-[#F87171]/35 dark:bg-[#C8202B]/20 dark:text-[#FCA5A5]"
              >
                {deleteRecordError}
              </div>
            )}

            {deleteRecordSql && (
              <div className="space-y-2 rounded-[10px] border border-[#E2E8F0] bg-[#F5F7FA] p-3 dark:border-white/10 dark:bg-[#07152C]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#07152C] dark:text-[#D5A52B]">
                    Minimum Required SQL for Review (Not Executed Automatically)
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleCopySql(deleteRecordSql, 'delete')}
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{copiedSqlKey === 'delete' ? 'Copied' : 'Copy SQL'}</span>
                  </Button>
                </div>
                <pre className="max-h-48 overflow-auto rounded-[8px] border border-[#E2E8F0] bg-white p-2.5 font-mono text-[11px] leading-relaxed text-[#07152C] dark:border-white/10 dark:bg-[#050D1B] dark:text-[#E2E8F0]">
                  {deleteRecordSql}
                </pre>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-3 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDeletingRecord}
                onClick={() => {
                  setDeleteRecordTarget(null);
                  setDeleteRecordError(null);
                  setDeleteRecordSql(null);
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="accent"
                size="sm"
                disabled={isDeletingRecord || !isVerifiedAdmin}
                onClick={() => void handleConfirmDeleteFeeRecord()}
              >
                {isDeletingRecord ? 'Deleting...' : 'Delete Fee Record'}
              </Button>
            </div>
          </div>
        )}
      </AdminModal>

      <AdminModal
        open={clearHistoryModalOpen}
        onClose={() => {
          if (!isClearingHistory) {
            setClearHistoryModalOpen(false);
            setClearHistoryError(null);
            setClearHistorySql(null);
          }
        }}
        title="Clear Payment History"
        subtitle="Review the scope before removing logged payment entries."
        maxWidth="md"
      >
        <div className="space-y-4">
          <div className="rounded-[12px] border border-[#C8202B]/25 bg-[#C8202B]/5 p-4 text-xs space-y-1.5 dark:border-[#F87171]/25 dark:bg-[#C8202B]/10">
            <p className="font-bold text-[#07152C] dark:text-white">
              {state.paymentHistory.length} payment history{' '}
              {state.paymentHistory.length === 1 ? 'entry' : 'entries'} will be removed.
            </p>
            <p className="leading-relaxed text-[#64748B] dark:text-[#A3B4CC]">
              This clears only the payment history log. Student fee records, fee packages, and
              student roster data will remain untouched.
            </p>
          </div>

          {clearHistoryError && (
            <div
              role="alert"
              className="rounded-[10px] border border-[#C8202B]/35 bg-[#C8202B]/10 p-3 text-xs font-medium text-[#C8202B] dark:border-[#F87171]/35 dark:bg-[#C8202B]/20 dark:text-[#FCA5A5]"
            >
              {clearHistoryError}
            </div>
          )}

          {clearHistorySql && (
            <div className="space-y-2 rounded-[10px] border border-[#E2E8F0] bg-[#F5F7FA] p-3 dark:border-white/10 dark:bg-[#07152C]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#07152C] dark:text-[#D5A52B]">
                  Minimum Required SQL for Review (Not Executed Automatically)
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleCopySql(clearHistorySql, 'clear')}
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copiedSqlKey === 'clear' ? 'Copied' : 'Copy SQL'}</span>
                </Button>
              </div>
              <pre className="max-h-48 overflow-auto rounded-[8px] border border-[#E2E8F0] bg-white p-2.5 font-mono text-[11px] leading-relaxed text-[#07152C] dark:border-white/10 dark:bg-[#050D1B] dark:text-[#E2E8F0]">
                {clearHistorySql}
              </pre>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-3 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isClearingHistory}
              onClick={() => {
                setClearHistoryModalOpen(false);
                setClearHistoryError(null);
                setClearHistorySql(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="accent"
              size="sm"
              disabled={
                isClearingHistory || !isVerifiedAdmin || state.paymentHistory.length === 0
              }
              onClick={() => void handleConfirmClearPaymentHistory()}
            >
              {isClearingHistory
                ? 'Clearing...'
                : `Clear ${state.paymentHistory.length} ${
                    state.paymentHistory.length === 1 ? 'Entry' : 'Entries'
                  }`}
            </Button>
          </div>
        </div>
      </AdminModal>
    </div>
  );
}
