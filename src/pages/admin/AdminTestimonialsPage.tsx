import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import type { AdminTestimonial, ApprovalStatus } from '@/src/types/admin';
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
import { Textarea } from '@/src/components/ui/Textarea';

const APPROVAL_BADGE: Record<ApprovalStatus, 'success' | 'warning' | 'neutral'> = {
  Approved: 'success',
  'Pending Review': 'warning',
  Archived: 'neutral',
};

export function AdminTestimonialsPage() {
  useDocumentTitle('Testimonials Management');
  const { showToast } = useAdminToast();
  const { state, persistCmsUpdate } = useAcademyState();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminTestimonial | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminTestimonial | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [authorName, setAuthorName] = useState('');
  const [authorRole, setAuthorRole] = useState('Player / Guardian');
  const [content, setContent] = useState('');
  const [approvalStatus, setApprovalStatus] = useState<ApprovalStatus>('Pending Review');
  const [published, setPublished] = useState(false);

  function openAdd() {
    setEditing(null);
    setAuthorName('');
    setAuthorRole('Player / Guardian');
    setContent('');
    setApprovalStatus('Approved');
    setPublished(true);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(t: AdminTestimonial) {
    setEditing(t);
    setAuthorName(t.authorName);
    setAuthorRole(t.authorRole);
    setContent(t.content);
    setApprovalStatus(t.approvalStatus);
    setPublished(t.published);
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!authorName.trim() || !content.trim()) {
      setFormError('Author name and testimonial content are required.');
      return;
    }
    if (containsUnsafeHtml([authorName, authorRole, content])) {
      setFormError('HTML tags (< or >) are not permitted.');
      return;
    }

    const cleanedAuthor = authorName.trim();
    setFormError(null);
    setIsSaving(true);
    try {
      if (editing) {
        const res = await persistCmsUpdate((prev) => ({
          ...prev,
          testimonials: prev.testimonials.map((t) =>
            t.id === editing.id
              ? {
                  ...t,
                  authorName: cleanedAuthor,
                  authorRole: authorRole.trim(),
                  content: content.trim(),
                  approvalStatus,
                  published,
                }
              : t,
          ),
        }));
        if (!res.ok) {
          setFormError(res.error ?? 'Failed to save testimonial.');
          return;
        }
        showToast(
          'Testimonial Updated',
          res.localOnly
            ? `${cleanedAuthor} saved locally (Local Preview Mode).`
            : `${cleanedAuthor} saved to Supabase.`,
        );
      } else {
        const next: AdminTestimonial = {
          id: `test-${Date.now()}`,
          authorName: cleanedAuthor,
          authorRole: authorRole.trim(),
          content: content.trim(),
          approvalStatus,
          published,
        };
        const res = await persistCmsUpdate((prev) => ({
          ...prev,
          testimonials: [next, ...prev.testimonials],
        }));
        if (!res.ok) {
          setFormError(res.error ?? 'Failed to add testimonial.');
          return;
        }
        showToast(
          'Testimonial Added',
          res.localOnly
            ? `${next.authorName} added locally (Local Preview Mode).`
            : `${next.authorName} saved to Supabase.`,
        );
      }
      setFormOpen(false);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleTogglePublish(t: AdminTestimonial) {
    const nextPublished = !t.published;
    const res = await persistCmsUpdate((prev) => ({
      ...prev,
      testimonials: prev.testimonials.map((item) =>
        item.id === t.id ? { ...item, published: nextPublished } : item,
      ),
    }));
    if (!res.ok) {
      showToast('Update Failed', res.error ?? 'Could not update testimonial visibility.', 'warning');
      return;
    }
    showToast(
      nextPublished ? 'Testimonial Published' : 'Testimonial Hidden',
      res.localOnly
        ? `${t.authorName} visibility updated locally (Local Preview Mode).`
        : `${t.authorName} visibility saved to Supabase.`,
      'info',
    );
  }

  async function handleConfirmDelete(): Promise<boolean> {
    if (!deleteTarget) return true;
    const target = deleteTarget;
    const res = await persistCmsUpdate((prev) => ({
      ...prev,
      testimonials: prev.testimonials.filter((item) => item.id !== target.id),
    }));
    if (!res.ok) {
      showToast('Delete Failed', res.error ?? 'Could not remove testimonial.', 'warning');
      return false;
    }
    showToast(
      'Testimonial Deleted',
      res.localOnly
        ? 'Entry removed locally (Local Preview Mode).'
        : 'Entry deleted from Supabase.',
      'warning',
    );
    return true;
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Testimonials Management"
        description="Manage curated player and guardian quotes saved in website content settings. Visitor review submissions are moderated under Reviews."
        actions={
          <Button type="button" variant="primary" size="sm" onClick={openAdd}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Testimonial</span>
          </Button>
        }
      />

      {state.testimonials.length === 0 ? (
        <Card padding="md">
          <AdminEmptyState
            title="No curated testimonials added yet"
            description="Only verified, approved parent and player quotes added here appear alongside approved reviews."
            action={
              <Button type="button" variant="primary" size="sm" onClick={openAdd}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Verified Testimonial</span>
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:items-start">
          {state.testimonials.map((t) => (
            <Card key={t.id} padding="md" className="flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#07152C] dark:text-white">
                      {t.authorName}
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">{t.authorRole}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <AdminStatusBadge
                      label={t.approvalStatus}
                      variant={APPROVAL_BADGE[t.approvalStatus]}
                    />
                    <AdminStatusBadge
                      label={t.published ? 'Published' : 'Hidden'}
                      variant={t.published ? 'navy' : 'neutral'}
                    />
                  </div>
                </div>
                <blockquote className="text-xs leading-relaxed text-[#07152C] dark:text-[#E2E8F0]">
                  &ldquo;{t.content}&rdquo;
                </blockquote>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-3 dark:border-white/10">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleTogglePublish(t)}
                >
                  {t.published ? (
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{t.published ? 'Unpublish' : 'Publish'}</span>
                </Button>
                <Button type="button" variant="secondary" size="sm" onClick={() => openEdit(t)}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </Button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(t)}
                  aria-label={`Delete testimonial from ${t.authorName}`}
                  className="inline-flex h-10 items-center justify-center rounded-[10px] border border-[#C8202B]/30 px-3 text-xs text-[#C8202B] hover:bg-[#C8202B]/10 dark:border-[#F87171]/35 dark:text-[#FCA5A5] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <AdminModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Testimonial' : 'Add Testimonial'}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Student / Guardian Name"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              required
            />
            <Input
              label="Role / Relationship"
              value={authorRole}
              onChange={(e) => setAuthorRole(e.target.value)}
              required
            />
          </div>
          <Textarea
            label="Testimonial Content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            required
          />
          <Select
            label="Approval Status"
            value={approvalStatus}
            onChange={(e) => setApprovalStatus(e.target.value as ApprovalStatus)}
            options={[
              { value: 'Approved', label: 'Approved' },
              { value: 'Pending Review', label: 'Pending Review' },
              { value: 'Archived', label: 'Archived' },
            ]}
          />
          <label className="inline-flex items-center gap-2.5 text-sm text-[#07152C] dark:text-[#E2E8F0] cursor-pointer">
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
              className="h-4 w-4 accent-[#D5A52B]"
            />
            <span>Published on public pages</span>
          </label>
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
              {isSaving ? 'Saving...' : editing ? 'Save Testimonial' : 'Add Testimonial'}
            </Button>
          </div>
        </form>
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Testimonial"
        message={`Delete testimonial from ${deleteTarget?.authorName ?? ''}?`}
        confirmLabel="Delete"
        tone="danger"
      />
    </div>
  );
}
