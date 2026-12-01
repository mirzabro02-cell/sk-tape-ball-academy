import { useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Eye, EyeOff, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { ADMIN_IMAGE_ASSETS } from '@/src/assets/branding';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import type { AdminProgram } from '@/src/types/admin';
import { createManagedMedia, type ManagedMediaValue } from '@/src/types/media';
import { containsUnsafeHtml } from '@/src/utils/validation';
import {
  AdminConfirmDialog,
  AdminModal,
  AdminPageHeader,
  AdminStatusBadge,
} from '@/src/components/admin/AdminPrimitives';
import { ImageManager } from '@/src/components/admin/ImageManager';
import { useAdminToast } from '@/src/components/admin/AdminToastContext';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { MediaImage } from '@/src/components/ui/MediaImage';
import { Select } from '@/src/components/ui/Select';
import { Textarea } from '@/src/components/ui/Textarea';

function splitLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function AdminProgramsPage() {
  useDocumentTitle('Program Management');
  const { showToast } = useAdminToast();
  const { state, persistCmsUpdate } = useAcademyState();

  const programs = state.programs;
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminProgram | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminProgram | null>(null);
  const [deleteBlockedMessage, setDeleteBlockedMessage] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AdminProgram['category']>('Skill Track');
  const [description, setDescription] = useState('');
  const [focusLabel, setFocusLabel] = useState('To be confirmed');
  const [introduction, setIntroduction] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [approachText, setApproachText] = useState('');
  const [scheduleNote, setScheduleNote] = useState('To be confirmed');
  const [programMedia, setProgramMedia] = useState<ManagedMediaValue>(
    createManagedMedia(ADMIN_IMAGE_ASSETS[0]?.path),
  );
  const [published, setPublished] = useState(true);

  const filtered = useMemo(() => {
    if (categoryFilter === 'All') return programs;
    return programs.filter((p) => p.category === categoryFilter);
  }, [programs, categoryFilter]);

  function getLinkedCounts(prog: AdminProgram) {
    const normalizedTitle = prog.title.trim().toLowerCase();
    const linkedStudents = state.students.filter(
      (s) => s.program.trim().toLowerCase() === normalizedTitle,
    ).length;
    const linkedAdmissions = state.applications.filter(
      (a) => a.requestedProgram.trim().toLowerCase() === normalizedTitle,
    ).length;
    return { linkedStudents, linkedAdmissions };
  }

  function openAdd() {
    setEditing(null);
    setValidationError(null);
    setDeleteBlockedMessage(null);
    setTitle('');
    setCategory('Skill Track');
    setDescription('');
    setFocusLabel('To be confirmed');
    setIntroduction('');
    setSkillsText('');
    setApproachText(
      'Assess the player and identify strengths and weaknesses\nWork on specific areas through drills and practice methods\nDevelop performance progressively',
    );
    setScheduleNote('To be confirmed');
    setProgramMedia(createManagedMedia(ADMIN_IMAGE_ASSETS[0]?.path));
    setPublished(false);
    setFormOpen(true);
  }

  function openEdit(prog: AdminProgram) {
    setEditing(prog);
    setValidationError(null);
    setDeleteBlockedMessage(null);
    setTitle(prog.title);
    setCategory(prog.category);
    setDescription(prog.description);
    setFocusLabel(prog.focusLabel ?? 'To be confirmed');
    setIntroduction(prog.introduction ?? prog.description);
    setSkillsText((prog.skillsCovered ?? []).join('\n'));
    setApproachText((prog.trainingApproach ?? []).join('\n'));
    setScheduleNote(prog.scheduleAndFeeNote ?? 'To be confirmed');
    setProgramMedia(createManagedMedia(prog.imagePath, prog.imageTransform));
    setPublished(prog.published);
    setFormOpen(true);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError(null);

    if (!title.trim() || !description.trim()) {
      setValidationError('Program title and short summary are required.');
      return;
    }

    if (
      containsUnsafeHtml([
        title,
        description,
        focusLabel,
        introduction,
        skillsText,
        approachText,
        scheduleNote,
      ])
    ) {
      setValidationError('HTML tags (< or >) are not allowed in program fields.');
      return;
    }

    const imagePath = programMedia.src || ADMIN_IMAGE_ASSETS[0]?.path || '';
    const cleanedSkills = splitLines(skillsText);
    const cleanedApproach = splitLines(approachText);
    const cleanedFocus = focusLabel.trim() || 'To be confirmed';
    const cleanedIntro = introduction.trim() || description.trim() || 'To be confirmed';
    const cleanedScheduleNote = scheduleNote.trim() || 'To be confirmed';
    const cleanedTitle = title.trim();
    const cleanedDescription = description.trim();

    setIsSaving(true);
    try {
      if (editing) {
        const res = await persistCmsUpdate((prev) => ({
          ...prev,
          programs: prev.programs.map((p) =>
            p.id === editing.id
              ? {
                  ...p,
                  title: cleanedTitle,
                  category,
                  description: cleanedDescription,
                  focusLabel: cleanedFocus,
                  introduction: cleanedIntro,
                  skillsCovered: cleanedSkills,
                  trainingApproach: cleanedApproach,
                  scheduleAndFeeNote: cleanedScheduleNote,
                  imagePath,
                  imageTransform: programMedia.transform,
                  published,
                }
              : p,
          ),
        }));

        if (!res.ok) {
          setValidationError(res.error ?? 'Failed to save program changes to Supabase.');
          return;
        }

        showToast(
          'Program Updated',
          res.localOnly
            ? `${cleanedTitle} saved locally (Local Preview Mode — not synced to Supabase).`
            : `${cleanedTitle} saved to Supabase.`,
        );
      } else {
        const next: AdminProgram = {
          id: `prog-${Date.now()}`,
          code: String(programs.length + 1).padStart(2, '0'),
          title: cleanedTitle,
          category,
          description: cleanedDescription,
          focusLabel: cleanedFocus,
          introduction: cleanedIntro,
          skillsCovered: cleanedSkills,
          trainingApproach: cleanedApproach,
          scheduleAndFeeNote: cleanedScheduleNote,
          imagePath,
          imageTransform: programMedia.transform,
          published,
          enrolledDemoCount: 0,
        };
        const res = await persistCmsUpdate((prev) => ({
          ...prev,
          programs: [...prev.programs, next],
        }));

        if (!res.ok) {
          setValidationError(res.error ?? 'Failed to create program in Supabase.');
          return;
        }

        showToast(
          'Program Added',
          res.localOnly
            ? `${next.title} created locally (Local Preview Mode — not synced to Supabase).`
            : `${next.title} saved to Supabase.`,
        );
      }
      setFormOpen(false);
    } finally {
      setIsSaving(false);
    }
  }

  async function togglePublish(prog: AdminProgram) {
    setDeleteBlockedMessage(null);
    const res = await persistCmsUpdate((prev) => ({
      ...prev,
      programs: prev.programs.map((p) => (p.id === prog.id ? { ...p, published: !p.published } : p)),
    }));
    if (!res.ok) {
      showToast('Update Failed', res.error ?? 'Could not update program visibility.', 'warning');
      return;
    }
    showToast(
      prog.published ? 'Program Hidden' : 'Program Published',
      res.localOnly
        ? `${prog.title} visibility updated locally (Local Preview Mode).`
        : `${prog.title} visibility saved to Supabase.`,
      'info',
    );
  }

  function handleDeleteClick(prog: AdminProgram) {
    const { linkedStudents, linkedAdmissions } = getLinkedCounts(prog);
    if (linkedStudents > 0 || linkedAdmissions > 0) {
      const parts: string[] = [];
      if (linkedStudents > 0) {
        parts.push(`${linkedStudents} enrolled student${linkedStudents === 1 ? '' : 's'}`);
      }
      if (linkedAdmissions > 0) {
        parts.push(`${linkedAdmissions} admission application${linkedAdmissions === 1 ? '' : 's'}`);
      }
      const message = `Cannot delete "${prog.title}" because it is linked to ${parts.join(' and ')}. Use "Hide" instead to unpublish this program from the public website without breaking existing records.`;
      setDeleteBlockedMessage(message);
      showToast('Deletion Blocked', message, 'warning');
      return;
    }

    setDeleteBlockedMessage(null);
    setDeleteTarget(prog);
  }

  async function handleConfirmDelete(): Promise<boolean> {
    if (!deleteTarget) return true;
    const target = deleteTarget;
    const { linkedStudents, linkedAdmissions } = getLinkedCounts(target);
    if (linkedStudents > 0 || linkedAdmissions > 0) {
      showToast(
        'Deletion Blocked',
        `"${target.title}" is now linked to existing records. Use "Hide" instead.`,
        'warning',
      );
      return true;
    }

    const res = await persistCmsUpdate((prev) => ({
      ...prev,
      programs: prev.programs.filter((p) => p.id !== target.id),
    }));

    if (!res.ok) {
      showToast('Delete Failed', res.error ?? 'Could not delete program from Supabase.', 'warning');
      return false;
    }

    showToast(
      'Program Deleted',
      res.localOnly
        ? `${target.title} removed locally (Local Preview Mode).`
        : `${target.title} permanently deleted from Supabase.`,
      'warning',
    );
    return true;
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Training Programs Management"
        description="Manage academy coaching tracks, detail-page content, imagery, and publish visibility."
        actions={
          <Button type="button" variant="primary" size="sm" onClick={openAdd}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Program</span>
          </Button>
        }
      />

      {deleteBlockedMessage && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-[12px] border border-[#D5A52B]/50 bg-[#D5A52B]/12 px-4 py-3 text-xs font-medium text-[#07152C] dark:border-[#D5A52B]/40 dark:bg-[#D5A52B]/15 dark:text-[#FDE68A]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309] dark:text-[#FBBF24]" aria-hidden="true" />
            <span>{deleteBlockedMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setDeleteBlockedMessage(null)}
            aria-label="Dismiss notice"
            className="shrink-0 rounded p-0.5 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {['All', 'Skill Track', 'Level Track', 'Individual Coaching'].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`rounded-[10px] border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              categoryFilter === cat
                ? 'border-[#07152C] bg-[#07152C] text-white dark:border-[#D5A52B] dark:bg-[#D5A52B] dark:text-[#050D1B]'
                : 'border-[#E2E8F0] bg-white text-[#07152C] hover:bg-[#F5F7FA] dark:border-white/15 dark:bg-[#0F213B] dark:text-[#E2E8F0] dark:hover:bg-[#162B4D]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((prog) => (
          <Card key={prog.id} padding="sm" className="overflow-hidden flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <MediaImage
                src={prog.imagePath}
                alt={prog.title}
                transform={prog.imageTransform}
                className="aspect-video w-full rounded-[10px]"
              />

              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#A3B4CC]">
                    {prog.code} · {prog.category}
                  </p>
                  <h2 className="text-base font-bold text-[#07152C] dark:text-white">
                    {prog.title}
                  </h2>
                </div>
                <AdminStatusBadge
                  label={prog.published ? 'Published' : 'Hidden'}
                  variant={prog.published ? 'success' : 'neutral'}
                />
              </div>

              <p className="text-xs leading-relaxed text-[#64748B] dark:text-[#A3B4CC]">
                {prog.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3 dark:border-white/10">
              <button
                type="button"
                onClick={() => handleDeleteClick(prog)}
                aria-label={`Delete ${prog.title}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#C8202B]/30 px-3 text-xs font-semibold text-[#C8202B] hover:bg-[#C8202B]/10 dark:border-[#F87171]/35 dark:text-[#FCA5A5] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void togglePublish(prog)}
                >
                  {prog.published ? (
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{prog.published ? 'Hide' : 'Publish'}</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => openEdit(prog)}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <AdminModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Training Program & Detail Page' : 'Add Training Program'}
        maxWidth="xl"
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <ImageManager
            label="Program Cover Image"
            value={programMedia}
            onChange={setProgramMedia}
            aspectRatio="16/9"
            presetAssets={ADMIN_IMAGE_ASSETS.map((a) => ({ label: a.label, src: a.path }))}
            storageFolder="programs"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Program Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Fitness"
              required
            />
            <Select
              label="Program Category"
              value={category}
              onChange={(e) => setCategory(e.target.value as AdminProgram['category'])}
              options={[
                { value: 'Skill Track', label: 'Skill Track' },
                { value: 'Level Track', label: 'Level Track' },
                { value: 'Individual Coaching', label: 'Individual Coaching' },
              ]}
            />
          </div>

          <Input
            label="Track Focus Label (Shown in Detail Hero Aside)"
            value={focusLabel}
            onChange={(e) => setFocusLabel(e.target.value)}
            placeholder="To be confirmed"
          />

          <Textarea
            label="Card Summary Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            required
          />

          <Textarea
            label="Detail Page Introduction"
            value={introduction}
            onChange={(e) => setIntroduction(e.target.value)}
            placeholder="Confirmed overview shown on the program detail page..."
            rows={3}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Textarea
              label="Confirmed Training Focus Points (One per line)"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="Enter one confirmed focus item per line (leave empty to show To be confirmed)"
              rows={4}
            />
            <Textarea
              label="Training Approach Steps (One per line)"
              value={approachText}
              onChange={(e) => setApproachText(e.target.value)}
              placeholder="Assess the player..."
              rows={4}
            />
          </div>

          <Input
            label="Schedule & Batch Placement Note"
            value={scheduleNote}
            onChange={(e) => setScheduleNote(e.target.value)}
            placeholder="To be confirmed"
          />

          <label className="inline-flex items-center gap-2.5 text-sm text-[#07152C] dark:text-[#E2E8F0] cursor-pointer">
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
              className="h-4 w-4 accent-[#D5A52B]"
            />
            <span>Visible on public Training Programs listing &amp; detail route</span>
          </label>

          {validationError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[10px] border border-[#C8202B]/30 bg-[#C8202B]/10 px-3.5 py-2.5 text-xs font-semibold text-[#C8202B] dark:border-[#F87171]/35 dark:text-[#FCA5A5]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{validationError}</span>
            </div>
          )}

          <div className="flex justify-end gap-3 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
            <Button type="button" variant="outline" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
              {isSaving ? 'Saving...' : editing ? 'Save Program' : 'Create Program'}
            </Button>
          </div>
        </form>
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Training Program"
        message={`Permanently delete "${deleteTarget?.title ?? ''}"? This removes the program from the catalog and cannot be undone.`}
        confirmLabel="Delete Program"
        tone="danger"
      />
    </div>
  );
}
