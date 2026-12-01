import { useState, type FormEvent } from 'react';
import { Bold, Heading2, List, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { ADMIN_IMAGE_ASSETS } from '@/src/assets/branding';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import type { AdminBlogPost, BlogPostStatus } from '@/src/types/admin';
import { createManagedMedia, type ManagedMediaValue } from '@/src/types/media';
import { containsUnsafeHtml } from '@/src/utils/validation';
import {
  AdminConfirmDialog,
  AdminEmptyState,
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

function slugifyTitle(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function AdminBlogPage() {
  useDocumentTitle('Blog & Updates Management');
  const { showToast } = useAdminToast();
  const { state, persistCmsUpdate } = useAcademyState();

  const posts = state.blogPosts;
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminBlogPost | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminBlogPost | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState('Academy Updates');
  const [tagsText, setTagsText] = useState('');
  const [coverMedia, setCoverMedia] = useState<ManagedMediaValue>(createManagedMedia(null));
  const [bodyText, setBodyText] = useState('');
  const [status, setStatus] = useState<BlogPostStatus>('Draft');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');

  function openCreate() {
    setEditing(null);
    setTitle('');
    setSlug('');
    setCategory('Academy Updates');
    setTagsText('Tape Ball, Coaching');
    setCoverMedia(createManagedMedia(null));
    setBodyText('');
    setStatus('Draft');
    setSeoTitle('');
    setSeoDescription('');
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(post: AdminBlogPost) {
    setEditing(post);
    setTitle(post.title);
    setSlug(post.slug);
    setCategory(post.category);
    setTagsText(post.tags.join(', '));
    setCoverMedia(createManagedMedia(post.featuredImage, post.imageTransform));
    setBodyText(post.bodyText);
    setStatus(post.status);
    setSeoTitle(post.seoTitle);
    setSeoDescription(post.seoDescription);
    setFormError(null);
    setFormOpen(true);
  }

  function insertFormattingToken(token: string) {
    setBodyText((prev) => (prev ? `${prev}\n${token}` : token));
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !slug.trim()) {
      setFormError('Article title and URL slug are required.');
      return;
    }
    if (containsUnsafeHtml([title, slug, category, tagsText, bodyText, seoTitle, seoDescription])) {
      setFormError('HTML tags (< or >) are not permitted.');
      return;
    }

    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const cleanedTitle = title.trim();
    const cleanedSlug = slug.trim();

    setFormError(null);
    setIsSaving(true);
    try {
      if (editing) {
        const res = await persistCmsUpdate((prev) => ({
          ...prev,
          blogPosts: prev.blogPosts.map((p) =>
            p.id === editing.id
              ? {
                  ...p,
                  title: cleanedTitle,
                  slug: cleanedSlug,
                  category: category.trim(),
                  tags,
                  featuredImage: coverMedia.src || '',
                  imageTransform: coverMedia.transform,
                  bodyText,
                  status,
                  seoTitle,
                  seoDescription,
                  updatedLabel: 'Updated',
                }
              : p,
          ),
        }));
        if (!res.ok) {
          setFormError(res.error ?? 'Failed to update article.');
          return;
        }
        showToast(
          'Article Updated',
          res.localOnly
            ? `"${cleanedTitle}" saved locally (Local Preview Mode).`
            : `"${cleanedTitle}" saved to Supabase.`,
        );
      } else {
        const next: AdminBlogPost = {
          id: `blog-${Date.now()}`,
          title: cleanedTitle,
          slug: cleanedSlug,
          category: category.trim(),
          tags,
          featuredImage: coverMedia.src || '',
          imageTransform: coverMedia.transform,
          bodyText,
          status,
          seoTitle: seoTitle || `${cleanedTitle} | SK Tape Ball Academy`,
          seoDescription,
          updatedLabel: 'Drafted',
        };
        const res = await persistCmsUpdate((prev) => ({
          ...prev,
          blogPosts: [next, ...prev.blogPosts],
        }));
        if (!res.ok) {
          setFormError(res.error ?? 'Failed to save article.');
          return;
        }
        showToast(
          'Article Created',
          res.localOnly
            ? `"${next.title}" saved locally as ${status} (Local Preview Mode).`
            : `"${next.title}" saved to Supabase as ${status}.`,
        );
      }
      setFormOpen(false);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete(): Promise<boolean> {
    if (!deleteTarget) return true;
    const target = deleteTarget;
    const res = await persistCmsUpdate((prev) => ({
      ...prev,
      blogPosts: prev.blogPosts.filter((p) => p.id !== target.id),
    }));
    if (!res.ok) {
      showToast('Delete Failed', res.error ?? 'Could not remove article.', 'warning');
      return false;
    }
    showToast(
      'Article Removed',
      res.localOnly
        ? `${target.title} deleted locally (Local Preview Mode).`
        : `${target.title} deleted from Supabase.`,
      'warning',
    );
    return true;
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Blog & Updates Management"
        description="Write coaching notes and academy updates published directly to the public /updates feed."
        actions={
          <Button type="button" variant="primary" size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create Article</span>
          </Button>
        }
      />

      {posts.length === 0 ? (
        <Card padding="md">
          <AdminEmptyState
            title="No articles drafted yet"
            description="Create academy announcements or tape ball technique notes here."
            action={
              <Button type="button" variant="primary" size="sm" onClick={openCreate}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create First Article</span>
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:items-start">
          {posts.map((post) => (
            <Card key={post.id} padding="sm" className="flex flex-col justify-between gap-4">
              <div className="space-y-3">
                {post.featuredImage && (
                  <MediaImage
                    src={post.featuredImage}
                    alt={post.title}
                    transform={post.imageTransform}
                    className="aspect-video w-full rounded-[10px]"
                  />
                )}

                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold text-[#C8202B] dark:text-[#FCA5A5]">
                      {post.category}
                    </p>
                    <h2 className="text-base font-bold text-[#07152C] dark:text-white">
                      {post.title}
                    </h2>
                  </div>
                  <AdminStatusBadge
                    label={post.status}
                    variant={post.status === 'Published' ? 'success' : 'warning'}
                  />
                </div>

                <p className="text-xs leading-relaxed text-[#64748B] dark:text-[#A3B4CC] line-clamp-3">
                  {post.bodyText}
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(post)}
                  aria-label={`Delete ${post.title}`}
                  className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-[#C8202B]/30 px-2.5 text-[11px] font-semibold text-[#C8202B] hover:bg-[#C8202B]/10 dark:border-[#F87171]/35 dark:text-[#FCA5A5] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <Button type="button" variant="secondary" size="sm" onClick={() => openEdit(post)}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <AdminModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Article' : 'Create Article'}
        maxWidth="xl"
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <ImageManager
            label="Featured Image (Optional)"
            value={coverMedia}
            onChange={setCoverMedia}
            aspectRatio="16/9"
            presetAssets={ADMIN_IMAGE_ASSETS.map((a) => ({ label: a.label, src: a.path }))}
            storageFolder="blog"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Article Title"
              value={title}
              onChange={(e) => {
                const nextTitle = e.target.value;
                setTitle(nextTitle);
                if (!editing) {
                  setSlug(slugifyTitle(nextTitle));
                }
              }}
              required
            />
            <Input
              label="URL Slug"
              value={slug}
              onChange={(e) => setSlug(slugifyTitle(e.target.value))}
              required
            />
            <Input
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
            <Select
              label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as BlogPostStatus)}
              options={[
                { value: 'Draft', label: 'Draft' },
                { value: 'Published', label: 'Published' },
              ]}
            />
          </div>

          <Input
            label="Tags (Comma-separated)"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
          />

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-[#07152C] dark:text-[#E2E8F0]">
                Article Body
              </span>
              <div className="inline-flex items-center gap-1 rounded-[8px] border border-[#E2E8F0] bg-[#F5F7FA] p-1 dark:border-white/15 dark:bg-[#07152C]">
                <button
                  type="button"
                  onClick={() => insertFormattingToken('## Section Heading')}
                  className="inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-[11px] font-semibold text-[#07152C] hover:bg-white dark:text-[#E2E8F0] dark:hover:bg-[#162B4D] cursor-pointer"
                >
                  <Heading2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Heading</span>
                </button>
                <button
                  type="button"
                  onClick={() => insertFormattingToken('**Key Coaching Point**')}
                  className="inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-[11px] font-semibold text-[#07152C] hover:bg-white dark:text-[#E2E8F0] dark:hover:bg-[#162B4D] cursor-pointer"
                >
                  <Bold className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Bold</span>
                </button>
                <button
                  type="button"
                  onClick={() => insertFormattingToken('- Key drill item')}
                  className="inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-[11px] font-semibold text-[#07152C] hover:bg-white dark:text-[#E2E8F0] dark:hover:bg-[#162B4D] cursor-pointer"
                >
                  <List className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Bullet</span>
                </button>
              </div>
            </div>
            <Textarea
              label=""
              aria-label="Article Body Content"
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              required
            />
          </div>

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
              {isSaving ? 'Saving...' : editing ? 'Save Article' : 'Create Article'}
            </Button>
          </div>
        </form>
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Article"
        message={`Delete "${deleteTarget?.title ?? ''}"?`}
        confirmLabel="Delete"
        tone="danger"
      />
    </div>
  );
}
