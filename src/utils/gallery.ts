import { ADMIN_IMAGE_ASSETS } from '@/src/assets/branding';
import type { AdminMediaItem, GalleryMediaAsset } from '@/src/types/admin';
import { sanitizeConfirmedText } from '@/src/utils/validation';

export const SEEDED_SAMPLE_GALLERY_IDS = new Set([
  'med-stadium',
  'med-hero',
  'med-lanes',
  'med-batting',
  'med-bowling',
  'med-fielding',
]);

const BUNDLED_DEMO_IMAGE_PATHS = new Set<string>(
  ADMIN_IMAGE_ASSETS.map((asset) => asset.path.trim()),
);

export function isSeededSampleMedia(item: AdminMediaItem): boolean {
  const assetPath = item.assetPath?.trim() ?? '';
  return (
    SEEDED_SAMPLE_GALLERY_IDS.has(item.id) ||
    item.uploadedLabel === 'Sample Visual' ||
    (Boolean(assetPath) && BUNDLED_DEMO_IMAGE_PATHS.has(assetPath))
  );
}

export function getGalleryImageAssets(item: AdminMediaItem): GalleryMediaAsset[] {
  const assets = Array.isArray(item.assets)
    ? item.assets.filter(
        (asset) => asset.mediaType === 'image' && typeof asset.url === 'string' && asset.url.trim(),
      )
    : [];
  const cover = item.mediaType === 'image' ? item.assetPath?.trim() : '';
  if (cover && !assets.some((asset) => asset.url === cover)) {
    assets.unshift({ id: `cover-${item.id}`, mediaType: 'image', url: cover });
  }
  return assets;
}

export function getGalleryVideoAssets(item: AdminMediaItem): GalleryMediaAsset[] {
  const assets = Array.isArray(item.assets)
    ? item.assets.filter(
        (asset) => asset.mediaType === 'video' && typeof asset.url === 'string' && asset.url.trim(),
      )
    : [];
  const legacyUrl = item.mediaType === 'video' ? item.videoUrl?.trim() : '';
  if (legacyUrl && !assets.some((asset) => asset.url === legacyUrl)) {
    assets.push({ id: `legacy-video-${item.id}`, mediaType: 'video', url: legacyUrl });
  }
  return assets;
}

export function isDirectPlayableVideoUrl(url: string): boolean {
  try {
    const pathname = new URL(url).pathname.toLowerCase();
    return /\.(mp4|m4v|webm|ogv|ogg|mov)$/.test(pathname);
  } catch {
    return false;
  }
}

export function isApprovedGalleryMedia(item: AdminMediaItem): boolean {
  if (!item.published) return false;
  if (isSeededSampleMedia(item)) return false;

  const title = sanitizeConfirmedText(item.title);
  const hasUsableAsset = getGalleryImageAssets(item).length > 0 || getGalleryVideoAssets(item).length > 0;
  if (!title || !hasUsableAsset) return false;

  return true;
}
