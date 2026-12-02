import { useRef, useState } from 'react';
import { Film, Image as ImageIcon, LoaderCircle, Trash2, Upload } from 'lucide-react';
import { isSupabaseConfigured, rawSupabase } from '@/src/services/supabaseClient';
import type { GalleryMediaAsset } from '@/src/types/admin';

const IMAGE_LIMIT = 5 * 1024 * 1024;
const VIDEO_LIMIT = 50 * 1024 * 1024;

function getAssetType(file: File): GalleryMediaAsset['mediaType'] | null {
  const mime = file.type.toLowerCase();
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (
    ['image/jpeg', 'image/png', 'image/webp'].includes(mime) ||
    ['jpg', 'jpeg', 'png', 'webp'].includes(extension ?? '')
  ) {
    return 'image';
  }
  if (
    ['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg'].includes(mime) ||
    ['mp4', 'm4v', 'webm', 'mov', 'ogv', 'ogg'].includes(extension ?? '')
  ) {
    return 'video';
  }
  return null;
}

function getContentType(file: File, type: GalleryMediaAsset['mediaType']): string {
  if (file.type) return file.type;
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (type === 'image') {
    return extension === 'png' ? 'image/png' : extension === 'webp' ? 'image/webp' : 'image/jpeg';
  }
  if (extension === 'webm') return 'video/webm';
  if (extension === 'mov') return 'video/quicktime';
  if (extension === 'ogg' || extension === 'ogv') return 'video/ogg';
  return 'video/mp4';
}

function makeId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : String(Date.now()) + '-' + Math.random().toString(36).slice(2, 10);
}

export function GalleryAssetsManager({
  assets,
  onChange,
}: {
  assets: GalleryMediaAsset[];
  onChange: (assets: GalleryMediaAsset[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const selected = Array.from(files);
    const valid: Array<{ file: File; mediaType: GalleryMediaAsset['mediaType'] }> = [];

    for (const file of selected) {
      const mediaType = getAssetType(file);
      if (!mediaType) {
        setError('"' + file.name + '" is not a supported JPG, PNG, WebP, MP4, WebM, MOV, or OGG file.');
        continue;
      }
      const limit = mediaType === 'image' ? IMAGE_LIMIT : VIDEO_LIMIT;
      if (file.size > limit) {
        setError(
          mediaType === 'image'
            ? 'Each photo must be 5 MB or smaller: "' + file.name + '".'
            : 'Each video must be 50 MB or smaller: "' + file.name + '".',
        );
        continue;
      }
      valid.push({ file, mediaType });
    }

    if (!valid.length) {
      if (inputRef.current) inputRef.current.value = '';
      return;
    }
    if (!isSupabaseConfigured || !rawSupabase) {
      setError('Connect Supabase Storage before uploading gallery photos or videos.');
      if (inputRef.current) inputRef.current.value = '';
      return;
    }

    setIsUploading(true);
    const uploaded: GalleryMediaAsset[] = [];
    try {
      for (const [index, entry] of valid.entries()) {
        setProgress('Uploading ' + (index + 1) + ' of ' + valid.length + '…');
        const { file, mediaType } = entry;
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
        const objectPath = 'gallery/' + Date.now() + '-' + makeId() + '-' + (safeName || 'media');
        const contentType = getContentType(file, mediaType);
        const { error: uploadError } = await rawSupabase.storage
          .from('academy-media')
          .upload(objectPath, file, { upsert: false, contentType });

        if (uploadError) {
          throw new Error(
            'Upload failed for "' + file.name + '": ' + uploadError.message +
              '. Confirm the academy-media bucket allows this file type and size.',
          );
        }

        const { data } = rawSupabase.storage.from('academy-media').getPublicUrl(objectPath);
        if (!data.publicUrl) throw new Error('Storage returned no public URL for "' + file.name + '".');
        uploaded.push({ id: makeId(), mediaType, url: data.publicUrl, fileName: file.name });
      }

      if (uploaded.length) onChange([...assets, ...uploaded]);
    } catch (uploadError) {
      if (uploaded.length) onChange([...assets, ...uploaded]);
      setError(uploadError instanceof Error ? uploadError.message : 'Gallery media upload failed.');
    } finally {
      setProgress('');
      setIsUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="space-y-3 rounded-[14px] border border-[#E2E8F0] bg-[#F5F7FA]/80 p-4 dark:border-white/10 dark:bg-[#07152C]/80">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[#07152C] dark:text-white">More photos &amp; videos</p>
          <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">
            Select multiple files at once. Photos up to 5 MB each; videos up to 50 MB each.
          </p>
        </div>
        <button
          type="button"
          disabled={isUploading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex h-9 items-center gap-2 rounded-[9px] bg-[#07152C] px-3 text-xs font-semibold text-white hover:bg-[#162B4D] disabled:cursor-wait disabled:opacity-60 dark:bg-[#D5A52B] dark:text-[#07152C] dark:hover:bg-[#E2B84A]"
        >
          {isUploading ? (
            <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{isUploading ? progress || 'Uploading…' : 'Upload multiple files'}</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime,video/ogg,.m4v,.ogv"
          className="sr-only"
          onChange={(event) => void handleFiles(event.target.files)}
        />
      </div>

      {assets.length > 0 && (
        <ul className="space-y-2" aria-label="Uploaded gallery media">
          {assets.map((asset) => (
            <li
              key={asset.id}
              className="flex items-center gap-3 rounded-[10px] border border-[#E2E8F0] bg-white p-2.5 dark:border-white/10 dark:bg-[#0F213B]"
            >
              <span className="flex h-10 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#07152C] text-[#D5A52B]">
                {asset.mediaType === 'image' ? (
                  <img src={asset.url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <Film className="h-5 w-5" aria-hidden="true" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold text-[#07152C] dark:text-white">
                  {asset.fileName || (asset.mediaType === 'image' ? 'Photo' : 'Video')}
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wide text-[#64748B] dark:text-[#A3B4CC]">
                  {asset.mediaType === 'image' ? (
                    <ImageIcon className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Film className="h-3 w-3" aria-hidden="true" />
                  )}
                  {asset.mediaType}
                </span>
              </span>
              <button
                type="button"
                disabled={isUploading}
                onClick={() => onChange(assets.filter((entry) => entry.id !== asset.id))}
                aria-label={'Remove ' + (asset.fileName || asset.mediaType) + ' from this gallery item'}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#C8202B]/30 text-[#C8202B] hover:bg-[#C8202B]/10 disabled:opacity-50 dark:text-[#FCA5A5]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p role="alert" className="text-xs font-semibold text-[#C8202B] dark:text-[#FCA5A5]">
          {error}
        </p>
      )}
    </div>
  );
}
