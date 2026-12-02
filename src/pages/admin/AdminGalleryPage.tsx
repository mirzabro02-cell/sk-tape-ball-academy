import { useMemo, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Film, Image as ImageIcon, Pencil, Trash2, Upload } from 'lucide-react';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import type { AdminMediaItem } from '@/src/types/admin';
import type { GalleryMediaAsset } from '@/src/types/admin';
import { createManagedMedia, type ManagedMediaValue } from '@/src/types/media';
import {
  getGalleryImageAssets,
  getGalleryVideoAssets,
  isSeededSampleMedia,
} from '@/src/utils/gallery';
import { containsUnsafeHtml, sanitizeExternalUrl } from '@/src/utils/validation';
import {
  AdminConfirmDialog,
  AdminEmptyState,
  AdminModal,
  AdminPageHeader,
  AdminStatusBadge,
} from '@/src/components/admin/AdminPrimitives';
import { ImageManager } from '@/src/components/admin/ImageManager';
import { GalleryAssetsManager } from '@/src/components/admin/GalleryAssetsManager';
import { useAdminToast } from '@/src/components/admin/AdminToastContext';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { MediaImage } from '@/src/components/ui/MediaImage';
import { Select } from '@/src/components/ui/Select';
import { Textarea } from '@/src/components/ui/Textarea';
import { fetchSupabaseCmsSnapshot } from '@/src/services/supabaseAcademyService';
import { isSupabaseConfigured } from '@/src/services/supabaseClient';

const CATEGORIES: AdminMediaItem['category'][] = [
  'Training Drills',
  'Match Highlights',
  'Bowling Clinic',
  'Campus & Ground',
];

export function AdminGalleryPage() {
  useDocumentTitle('Gallery Management');
  const { showToast } = useAdminToast();
  const { state, persistCmsUpdate, setGallery } = useAcademyState();

  const media = state.gallery;
  const [mediaTypeTab, setMediaTypeTab] = useState<'all' | 'image' | 'video'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminMediaItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminMediaItem | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AdminMediaItem['category']>('Training Drills');
  const [caption, setCaption] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [mediaValue, setMediaValue] = useState<ManagedMediaValue>(createManagedMedia(null));
  const [mediaAssets, setMediaAssets] = useState<GalleryMediaAsset[]>([]);
  const [published, setPublished] = useState(true);

  const filtered = useMemo(() => {
    return media.filter((item) => {
      const matchesType =
        mediaTypeTab === 'all' ||
        (mediaTypeTab === 'image'
          ? getGalleryImageAssets(item).length > 0
          : getGalleryVideoAssets(item).length > 0);
      const matchesCat = categoryFilter === 'All' || item.category === categoryFilter;
      return matchesType && matchesCat;
    });
  }, [media, mediaTypeTab, categoryFilter]);

  function openUpload() {
    setEditing(null);
    setMediaType('image');
    setTitle('');
    setCategory('Training Drills');
    setCaption('');
    setVideoUrl('');
    setMediaValue(createManagedMedia(null));
    setMediaAssets([]);
    setPublished(true);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(item: AdminMediaItem) {
    setEditing(item);
    setMediaType(item.mediaType);
    setTitle(item.title);
    setCategory(item.category);
    setCaption(item.caption);
    setVideoUrl(item.videoUrl ?? '');
    setMediaValue(
      createManagedMedia(isSeededSampleMedia(item) ? null : item.assetPath, item.imageTransform),
    );
    setMediaAssets(Array.isArray(item.assets) ? item.assets : []);
    setPublished(isSeededSampleMedia(item) ? false : item.published);
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedTitle = title.trim();
    const cleanedSrc = mediaValue.src?.trim() ?? '';
    if (!cleanedTitle || !cleanedSrc) {
      setFormError('Title and image asset are required.');
      return;
    }

    if (containsUnsafeHtml([cleanedTitle, caption])) {
      setFormError('HTML tags (< or >) are not permitted.');
      return;
    }

    const duplicateAsset = media.some(
      (item) => item.id !== editing?.id && item.assetPath.trim() === cleanedSrc,
    );
    if (duplicateAsset) {
      const msg =
        'Each gallery item must have its own image rather than reusing an image from another item.';
      setFormError(msg);
      showToast('Distinct Image Required', msg, 'warning');
      return;
    }

    let cleanedVideoUrl: string | undefined;
    if (mediaType === 'video' && videoUrl.trim()) {
      const validVideo = sanitizeExternalUrl(videoUrl);
      if (!validVideo) {
        const msg = 'Please enter a valid http:// or https:// video link, or leave the field blank.';
        setFormError(msg);
        showToast('Invalid Video URL', msg, 'warning');
        return;
      }
      cleanedVideoUrl = validVideo;
    }

    if (
      mediaType === 'video' &&
      !cleanedVideoUrl &&
      !mediaAssets.some((asset) => asset.mediaType === 'video')
    ) {
      setFormError('Add at least one uploaded video file or a valid video URL.');
      return;
    }

    setFormError(null);
    setIsSaving(true);
    try {
      if (editing) {
        const res = await persistCmsUpdate((prev) => ({
          ...prev,
          gallery: prev.gallery.map((m) =>
            m.id === editing.id
              ? {
                  ...m,
                  mediaType,
                  title: cleanedTitle,
                  category,
                  caption: caption.trim(),
                  assetPath: cleanedSrc,
                  videoUrl: cleanedVideoUrl,
                  assets: mediaAssets,
                  imageTransform: mediaValue.transform,
                  published,
                  uploadedLabel: 'Uploaded',
                }
              : m,
          ),
        }));
        if (!res.ok) {
          setFormError(res.error ?? 'Failed to save gallery item.');
          return;
        }
        showToast(
          'Gallery Updated',
          res.localOnly
            ? `${cleanedTitle} saved locally (Local Preview Mode).`
            : `${cleanedTitle} saved to Supabase.`,
        );
      } else {
        const next: AdminMediaItem = {
          id: `med-${Date.now()}`,
          mediaType,
          title: cleanedTitle,
          category,
          caption: caption.trim(),
          assetPath: cleanedSrc,
          videoUrl: cleanedVideoUrl,
          assets: mediaAssets,
          imageTransform: mediaValue.transform,
          published,
          uploadedLabel: 'Uploaded',
        };
        const res = await persistCmsUpdate((prev) => ({
          ...prev,
          gallery: [next, ...prev.gallery],
        }));
        if (!res.ok) {
          setFormError(res.error ?? 'Failed to add gallery item.');
          return;
        }
        showToast(
          'Media Added',
          res.localOnly
            ? `${next.title} added locally (Local Preview Mode).`
            : `${next.title} saved to Supabase.`,
        );
      }
      setFormOpen(false);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleTogglePublish(item: AdminMediaItem) {
    if (!item.published && isSeededSampleMedia(item)) {
      showToast(
        'Real Photo Required',
        'Replace this sample visual with an uploaded academy photo before publishing.',
        'warning',
      );
      openEdit(item);
      return;
    }

    const nextPublished = !item.published;
    const res = await persistCmsUpdate((prev) => ({
      ...prev,
      gallery: prev.gallery.map((m) => (m.id === item.id ? { ...m, published: nextPublished } : m)),
    }));
    if (!res.ok) {
      showToast('Update Failed', res.error ?? 'Could not update media visibility.', 'warning');
      return;
    }
    showToast(
      nextPublished ? 'Media Published' : 'Media Hidden',
      res.localOnly
        ? `${item.title} updated locally (Local Preview Mode).`
        : `${item.title} visibility saved to Supabase.`,
      'info',
    );
  }

  async function handleConfirmDelete(): Promise<boolean> {
    if (!deleteTarget) return true;
    const target = deleteTarget;
    const res = await persistCmsUpdate((prev) => ({
      ...prev,
      gallery: prev.gallery.filter((m) => m.id !== target.id),
    }));
    if (!res.ok) {
      showToast('Delete Failed', res.error ?? 'Could not remove gallery item.', 'warning');
      return false;
    }
    if (!res.localOnly && isSupabaseConfigured) {
      const verified = await fetchSupabaseCmsSnapshot();
      const remoteGallery = verified.data?.gallery;
      if (
        !verified.ok ||
        !Array.isArray(remoteGallery) ||
        remoteGallery.some((item) => item.id === target.id)
      ) {
        setGallery(
          Array.isArray(remoteGallery)
            ? (remoteGallery as AdminMediaItem[])
            : [...state.gallery, target],
        );
        showToast(
          'Delete Not Confirmed',
          verified.error ??
            'Supabase still returned this gallery item after saving. It was restored in the list so you can try again.',
          'warning',
        );
        return false;
      }
    }
    showToast(
      'Media Deleted',
      res.localOnly
        ? `${target.title} removed locally (Local Preview Mode).`
        : `${target.title} removed from Supabase.`,
      'warning',
    );
    return true;
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Gallery & Media Management"
        description="Create a gallery collection with multiple academy photos and videos, then control what visitors can see."
        actions={
          <Button type="button" variant="primary" size="sm" onClick={openUpload}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Add Media</span>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap rounded-[10px] border border-[#E2E8F0] bg-white p-1 gap-1 dark:border-white/15 dark:bg-[#0F213B]">
          {(
            [
              { id: 'all', label: 'All Media' },
              { id: 'image', label: 'Image Gallery' },
              { id: 'video', label: 'Videos & Clips' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMediaTypeTab(tab.id)}
              className={`rounded-[8px] px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                mediaTypeTab === tab.id
                  ? 'bg-[#07152C] text-white dark:bg-[#D5A52B] dark:text-[#050D1B]'
                  : 'text-[#64748B] hover:text-[#07152C] dark:text-[#A3B4CC] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter media by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-10 rounded-[10px] border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#07152C] dark:border-white/15 dark:bg-[#0F213B] dark:text-white"
        >
          <option value="All">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <Card padding="md">
          <AdminEmptyState
            title="No media items match"
            description="Upload a real photo using Device Upload or an HTTPS image URL."
            action={
              <Button type="button" variant="primary" size="sm" onClick={openUpload}>
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Add First Media Item</span>
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const isSample = isSeededSampleMedia(item);
            return (
              <Card key={item.id} padding="sm" className="flex flex-col justify-between gap-3">
                <div className="space-y-3">
                  <MediaImage
                    src={item.assetPath}
                    alt={item.title}
                    transform={item.imageTransform}
                    className="aspect-video w-full rounded-[10px]"
                  />

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#64748B] dark:text-[#A3B4CC]">
                        {item.mediaType === 'video' ? (
                          <Film
                            className="h-3.5 w-3.5 text-[#C8202B] dark:text-[#FCA5A5]"
                            aria-hidden="true"
                          />
                        ) : (
                          <ImageIcon className="h-3.5 w-3.5 text-[#8B6508] dark:text-[#D5A52B]" aria-hidden="true" />
                        )}
                        <span>
                          {item.category} · {getGalleryImageAssets(item).length} photos
                          {getGalleryVideoAssets(item).length > 0
                            ? ' · ' + getGalleryVideoAssets(item).length + ' videos'
                            : ''}
                        </span>
                      </p>
                      <h2 className="text-sm font-bold text-[#07152C] dark:text-white truncate">
                        {item.title}
                      </h2>
                    </div>
                    <AdminStatusBadge
                      label={isSample ? 'Sample (Hidden)' : item.published ? 'Published' : 'Hidden'}
                      variant={!isSample && item.published ? 'success' : 'neutral'}
                    />
                  </div>

                  {item.caption && (
                    <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">{item.caption}</p>
                  )}

                  {isSample && (
                    <p className="text-[11px] font-medium text-[#B45309] dark:text-[#FBBF24]">
                      Hidden sample visual — replace with an approved academy upload to publish.
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    aria-label={`Delete ${item.title}`}
                    className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-[#C8202B]/30 px-2.5 text-[11px] font-semibold text-[#C8202B] hover:bg-[#C8202B]/10 dark:border-[#F87171]/35 dark:text-[#FCA5A5] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleTogglePublish(item)}
                    >
                      {!isSample && item.published ? (
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{!isSample && item.published ? 'Hide' : 'Publish'}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => openEdit(item)}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <AdminModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Gallery Collection' : 'Add Gallery Collection'}
        maxWidth="xl"
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <ImageManager
            label={mediaType === 'video' ? 'Video Cover Thumbnail' : 'Cover Photo'}
            helperText="Choose the cover image shown on gallery cards. Add more photos and videos below."
            emptyPlaceholderLabel="Upload or link a cover photo"
            value={mediaValue}
            onChange={setMediaValue}
            aspectRatio="16/9"
            storageFolder="gallery"
          />

          <GalleryAssetsManager assets={mediaAssets} onChange={setMediaAssets} />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Media Type"
              value={mediaType}
              onChange={(e) => setMediaType(e.target.value as 'image' | 'video')}
              options={[
              { value: 'image', label: 'Photo Collection' },
              { value: 'video', label: 'Video Highlight' },
              ]}
            />
            <Select
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value as AdminMediaItem['category'])}
              options={CATEGORIES.map((c) => ({ value: c, label: c }))}
            />
          </div>

          <Input
            label="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          {mediaType === 'video' && (
            <Input
              label="Video URL (Optional — direct MP4/WebM files play in the gallery)"
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://example.com/highlight-video"
            />
          )}

          <Textarea
            label="Caption (Optional)"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />

          <label className="inline-flex items-center gap-2.5 text-sm text-[#07152C] dark:text-[#E2E8F0] cursor-pointer">
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
              className="h-4 w-4 accent-[#D5A52B]"
            />
            <span>Publish on public Gallery page</span>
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
            <Button type="submit" variant="primary" size="sm" disabled={!mediaValue.src || isSaving}>
              {isSaving ? 'Saving...' : editing ? 'Save Changes' : 'Add to Gallery'}
            </Button>
          </div>
        </form>
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Media Item"
        message={`Remove "${deleteTarget?.title ?? ''}" from the gallery?`}
        confirmLabel="Delete"
        tone="danger"
      />
    </div>
  );
}
