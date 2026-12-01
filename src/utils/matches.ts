import type { AdminMatch } from '@/src/types/admin';
import { sanitizeConfirmedText, sanitizeHttpsUrl } from '@/src/utils/validation';

const UNCONFIRMED_PLACEHOLDER_VALUES = new Set([
  'tbd',
  'date tbd',
  'location tbd',
  'to be confirmed',
  'to be announced',
  'n/a',
  'na',
  'none',
  '-',
]);

export function sanitizeMatchImageSrc(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  if (/^data:image\/(png|jpeg|jpg|webp);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }

  return sanitizeHttpsUrl(trimmed);
}

export function sanitizeVerifiedMatchField(value: string | null | undefined): string {
  const cleaned = sanitizeConfirmedText(value);
  if (!cleaned) return '';
  if (UNCONFIRMED_PLACEHOLDER_VALUES.has(cleaned.toLowerCase())) {
    return '';
  }
  return cleaned;
}

export function isVerifiedPublishedMatch(match: AdminMatch): boolean {
  if (match.published === false) {
    return false;
  }

  const title = sanitizeVerifiedMatchField(match.title);
  const academyTeam = sanitizeVerifiedMatchField(match.academyTeam);
  const opponentTeam = sanitizeVerifiedMatchField(match.opponentTeam);
  const dateText = sanitizeVerifiedMatchField(match.datePlaceholder);
  const locationText = sanitizeVerifiedMatchField(match.locationPlaceholder);

  if (!title || !academyTeam || !opponentTeam || !dateText || !locationText) {
    return false;
  }

  if (match.status === 'Completed') {
    const academyScore = sanitizeVerifiedMatchField(match.academyScore);
    const opponentScore = sanitizeVerifiedMatchField(match.opponentScore);
    const resultSummary = sanitizeVerifiedMatchField(match.resultSummary);
    if (!academyScore && !opponentScore && !resultSummary) {
      return false;
    }
  }

  return true;
}
