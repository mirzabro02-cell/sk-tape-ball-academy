import { ADMIN_IMAGE_ASSETS } from '@/src/assets/branding';
import type { AdminMediaItem } from '@/src/types/admin';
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

export function isApprovedGalleryMedia(item: AdminMediaItem): boolean {
  if (!item.published) return false;
  if (isSeededSampleMedia(item)) return false;

  const title = sanitizeConfirmedText(item.title);
  const assetPath = item.assetPath?.trim() ?? '';
  if (!title || !assetPath) return false;

  return true;
}
