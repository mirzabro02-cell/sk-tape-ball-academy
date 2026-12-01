import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, Pencil, RefreshCw, Star, Trash2, XCircle } from 'lucide-react';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useAdminAuth } from '@/src/context/AdminAuthContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import {
  deleteSupabaseReview,
  fetchAdminSupabaseReviews,
  moderateSupabaseReview,
  updateSupabaseReview,
} from '@/src/services/supabaseAcademyService';
import type { AdminModeratedReview, ReviewModerationStatus } from '@/src/types/admin';
import { cn } from '@/src/utils/cn';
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
import { Textarea } from '@/src/components/ui/Textarea';

const REVIEW_STATUS_BADGE: Record<
  ReviewModerationStatus,
  { label: string; variant: 'warning' | 'success' | 'danger' }
> = {
  pending: { label: 'Pending', variant: 'warning' },
  approved: { label: 'Approved', variant: 'success' },
  rejected: { label: 'Rejected', variant: 'danger' },
};

type ReviewFilter = 'pending' | 'approved' | 'rejected' | 'all';

function formatReviewTimestamp(iso: string | null): string {
  if (!iso) return 'Recorded';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function AdminReviewsPage() {
  useDocumentTitle('Reviews Moderation');
  const { showToast } = useAdminToast();
  const { isBackendConnected } = useAcademyState();
  const { user, isVerifiedAdmin } = useAdminAuth();

  const [reviews, setReviews] = useState<AdminModeratedReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [reviewsSchemaMissing, setReviewsSchemaMissing] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('pending');
  const [moderatingId, setModeratingId] = useState<string | null>(null);
  const [deleteReviewTarget, setDeleteReviewTarget] = useState<AdminModeratedReview | null>(null);

  const [editTarget, setEditTarget] = useState<AdminModeratedReview | null>(null);
  const [editName, setEditName] = useState('');
  const [editRating, setEditRating] = useState(5);
  const [editText, setEditText] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const canQuerySupabaseReviews =
    isBackendConnected && isVerifiedAdmin && user?.authSource === 'supabase';

  const loadSubmittedReviews = useCallback(async () => {
    if (!canQuerySupabaseReviews) {
      setReviews([]);
      setReviewsError(null);
      setReviewsSchemaMissing(false);
      return;
    }

    setReviewsLoading(true);
    setReviewsError(null);
    setReviewsSchemaMissing(false);
    try {
      const res = await fetchAdminSupabaseReviews();
      if (!res.ok) {
        setReviewsError(res.error ?? 'Unable to load submitted reviews from Supabase.');
        setReviewsSchemaMissing(Boolean(res.schemaMissingHint));
        return;
      }
      setReviews(res.data ?? []);
    } finally {
      setReviewsLoading(false);
    }
  }, [canQuerySupabaseReviews]);

  useEffect(() => {
    void loadSubmittedReviews();
  }, [loadSubmittedReviews]);

  const reviewCounts = useMemo(
    () => ({
      all: reviews.length,
      pending: reviews.filter((r) => r.status === 'pending').length,
      approved: reviews.filter((r) => r.status === 'approved').length,
      rejected: reviews.filter((r) => r.status === 'rejected').length,
    }),
    [reviews],
  );

  const filteredReviews = useMemo(() => {
    if (reviewFilter === 'all') return reviews;
    return reviews.filter((r) => r.status === reviewFilter);
  }, [reviews, reviewFilter]);

  async function handleModerateReview(
    review: AdminModeratedReview,
    decision: 'approved' | 'rejected',
  ) {
    setModeratingId(review.id);
    try {
      const res = await moderateSupabaseReview(review.id, decision);
      if (!res.ok || !res.data) {
        showToast(
          'Moderation Failed',
          res.error ?? 'Could not update review status.',
          'warning',
        );
        return;
      }
      setReviews((prev) => prev.map((item) => (item.id === review.id ? res.data! : item)));
      showToast(
        decision === 'approved' ? 'Review Approved' : 'Review Rejected',
        decision === 'approved'
          ? `Review from ${review.reviewerName} is now approved for public display on /reviews.`
          : `Review from ${review.reviewerName} was marked rejected and remains hidden publicly.`,
        decision === 'approved' ? 'success' : 'info',
      );
    } finally {
      setModeratingId(null);
    }
  }

  async function handleConfirmDeleteReview(): Promise<boolean> {
    if (!deleteReviewTarget) return true;
    const target = deleteReviewTarget;
    const res = await deleteSupabaseReview(target.id);
    if (!res.ok) {
      showToast('Delete Failed', res.error ?? 'Could not delete submitted review.', 'warning');
      return false;
    }
    setReviews((prev) => prev.filter((item) => item.id !== target.id));
    showToast('Review Deleted', `Removed review from ${target.reviewerName}.`, 'warning');
    return true;
  }

  function openEditModal(review: AdminModeratedReview) {
    if (!canQuerySupabaseReviews) return;
    setEditTarget(review);
    setEditName(review.reviewerName);
    setEditRating(review.rating);
    setEditText(review.reviewText);
    setEditError(null);
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editTarget || !canQuerySupabaseReviews) return;

    const cleanName = editName.trim();
    const cleanText = editText.trim();
    const cleanRating = Math.trunc(editRating);

    if (cleanName.length < 2 || cleanName.length > 80) {
      setEditError('Reviewer name is required (2 to 80 characters).');
      return;
    }
    if (!Number.isInteger(cleanRating) || cleanRating < 1 || cleanRating > 5) {
      setEditError('Please choose a star rating between 1 and 5.');
      return;
    }
    if (cleanText.length < 10 || cleanText.length > 1000) {
      setEditError('Written review is required (10 to 1000 characters).');
      return;
    }
    if (containsUnsafeHtml([cleanName, cleanText])) {
      setEditError('HTML tags (< or >) are not permitted.');
      return;
    }

    setIsSavingEdit(true);
    setEditError(null);
    try {
      const target = editTarget;
      const res = await updateSupabaseReview(target.id, {
        reviewerName: cleanName,
        rating: cleanRating,
        reviewText: cleanText,
      });

      if (!res.ok || !res.data) {
        const message = res.error ?? 'Could not save review edits.';
        setEditError(message);
        showToast('Update Failed', message, 'warning');
        return;
      }

      setReviews((prev) => prev.map((item) => (item.id === target.id ? res.data! : item)));
      showToast(
        'Review Updated',
        `Saved changes for ${res.data.reviewerName} (status remains ${REVIEW_STATUS_BADGE[res.data.status].label}).`,
        'success',
      );
      setEditTarget(null);
    } finally {
      setIsSavingEdit(false);
    }
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Public Reviews Moderation"
        description="Approve or reject visitor reviews submitted on the public /reviews page. Only verified admins (public.profiles role = 'admin') can view and moderate pending or rejected reviews."
        actions={
          canQuerySupabaseReviews ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadSubmittedReviews()}
              disabled={reviewsLoading}
            >
              <RefreshCw
                className={cn('h-4 w-4', reviewsLoading && 'animate-spin')}
                aria-hidden="true"
              />
              <span>Refresh Queue</span>
            </Button>
          ) : undefined
        }
      />

      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Filter reviews by moderation status"
      >
        {(
          [
            { key: 'pending', label: `Pending (${reviewCounts.pending})` },
            { key: 'approved', label: `Approved (${reviewCounts.approved})` },
            { key: 'rejected', label: `Rejected (${reviewCounts.rejected})` },
            { key: 'all', label: `All (${reviewCounts.all})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setReviewFilter(tab.key)}
            className={cn(
              'rounded-[10px] border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
              reviewFilter === tab.key
                ? 'border-[#07152C] bg-[#07152C] text-white dark:border-[#D5A52B] dark:bg-[#D5A52B] dark:text-[#050D1B]'
                : 'border-[#E2E8F0] bg-white text-[#07152C] hover:border-[#07152C]/40 dark:border-white/15 dark:bg-[#0F213B] dark:text-[#E2E8F0]',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {!canQuerySupabaseReviews ? (
        <Card padding="md">
          <AdminEmptyState
            title="Supabase admin session required"
            description="Sign in with a verified Supabase administrator account (public.profiles role = 'admin') to view and moderate submitted visitor reviews."
          />
        </Card>
      ) : reviewsError ? (
        <Card padding="md" className="space-y-3 border-[#C8202B]/30 dark:border-[#F87171]/30">
          <p className="text-sm font-bold text-[#C8202B] dark:text-[#FCA5A5]">
            {reviewsSchemaMissing
              ? 'Reviews moderation table not deployed yet'
              : 'Unable to load submitted reviews'}
          </p>
          <p className="text-xs leading-relaxed text-[#475569] dark:text-[#B8C7DF]">
            {reviewsSchemaMissing
              ? 'Review and apply reviews_moderation_migration.sql in your Supabase SQL Editor to create public.reviews, admin-only moderation RLS policies, and the approved-only public read RPC.'
              : reviewsError}
          </p>
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadSubmittedReviews()}
            >
              Retry
            </Button>
          </div>
        </Card>
      ) : reviewsLoading && reviews.length === 0 ? (
        <Card padding="md">
          <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">
            Loading submitted reviews...
          </p>
        </Card>
      ) : filteredReviews.length === 0 ? (
        <Card padding="md">
          <AdminEmptyState
            title={
              reviewFilter === 'all'
                ? 'No visitor reviews submitted yet'
                : `No ${reviewFilter} reviews`
            }
            description={
              reviewFilter === 'pending'
                ? 'All caught up. New reviews submitted on /reviews will appear here with Pending status.'
                : 'Switch filter tabs above to view reviews in other moderation states.'
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:items-start">
          {filteredReviews.map((review) => {
            const badge = REVIEW_STATUS_BADGE[review.status];
            const isBusy = moderatingId === review.id;
            return (
              <Card key={review.id} padding="md" className="flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#07152C] dark:text-white">
                        {review.reviewerName}
                      </h3>
                      <p className="text-xs text-[#64748B] dark:text-[#A3B4CC]">
                        Submitted {formatReviewTimestamp(review.createdAt)}
                      </p>
                    </div>
                    <AdminStatusBadge label={badge.label} variant={badge.variant} />
                  </div>

                  <div
                    className="inline-flex items-center gap-1"
                    aria-label={`Rated ${review.rating} out of 5 stars`}
                  >
                    {[1, 2, 3, 4, 5].map((starValue) => (
                      <Star
                        key={starValue}
                        aria-hidden="true"
                        className={cn(
                          'h-4 w-4',
                          starValue <= review.rating
                            ? 'fill-[#D5A83C] text-[#D5A83C]'
                            : 'text-[#CBD5E1] dark:text-white/20',
                        )}
                      />
                    ))}
                    <span className="ml-1.5 text-xs font-semibold text-[#475569] dark:text-[#B8C7DF] tabular-nums">
                      {review.rating} / 5
                    </span>
                  </div>

                  <blockquote className="text-xs leading-relaxed text-[#07152C] dark:text-[#E2E8F0]">
                    &ldquo;{review.reviewText}&rdquo;
                  </blockquote>

                  {review.moderatedAt && (
                    <p className="text-[11px] text-[#64748B] dark:text-[#859BB9]">
                      Moderated {formatReviewTimestamp(review.moderatedAt)}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E2E8F0] pt-3 dark:border-white/10">
                  <Button
                    type="button"
                    variant={review.status === 'approved' ? 'outline' : 'primary'}
                    size="sm"
                    disabled={isBusy || review.status === 'approved'}
                    onClick={() => void handleModerateReview(review, 'approved')}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{review.status === 'approved' ? 'Approved' : 'Approve'}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isBusy || review.status === 'rejected'}
                    onClick={() => void handleModerateReview(review, 'rejected')}
                  >
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{review.status === 'rejected' ? 'Rejected' : 'Reject'}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => openEditModal(review)}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </Button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setDeleteReviewTarget(review)}
                    aria-label={`Delete review from ${review.reviewerName}`}
                    className="inline-flex h-10 items-center justify-center rounded-[10px] border border-[#C8202B]/30 px-3 text-xs text-[#C8202B] hover:bg-[#C8202B]/10 disabled:opacity-50 dark:border-[#F87171]/35 dark:text-[#FCA5A5] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <AdminConfirmDialog
        open={Boolean(deleteReviewTarget)}
        onClose={() => setDeleteReviewTarget(null)}
        onConfirm={handleConfirmDeleteReview}
        title="Delete Submitted Review"
        message={`Permanently delete the submitted review from ${deleteReviewTarget?.reviewerName ?? ''}?`}
        confirmLabel="Delete"
        tone="danger"
      />

      <AdminModal
        open={Boolean(editTarget)}
        onClose={() => {
          if (!isSavingEdit) {
            setEditTarget(null);
            setEditError(null);
          }
        }}
        title="Edit Submitted Review"
        subtitle={
          editTarget
            ? `Editing review by ${editTarget.reviewerName} · Submitted ${formatReviewTimestamp(editTarget.createdAt)}`
            : undefined
        }
        maxWidth="md"
      >
        {editTarget && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#E2E8F0] bg-[#F5F7FA] px-3.5 py-2.5 text-xs dark:border-white/10 dark:bg-[#07152C]">
              <span className="text-[#475569] dark:text-[#B8C7DF]">
                Current status (preserved on save):
              </span>
              <AdminStatusBadge
                label={REVIEW_STATUS_BADGE[editTarget.status].label}
                variant={REVIEW_STATUS_BADGE[editTarget.status].variant}
              />
            </div>

            <Input
              label="Reviewer Name"
              value={editName}
              onChange={(e) => {
                setEditName(e.target.value);
                if (editError) setEditError(null);
              }}
              maxLength={80}
              required
              disabled={isSavingEdit}
            />

            <div className="space-y-1.5">
              <span className="block text-sm font-semibold text-[#07152C] dark:text-[#E2E8F0]">
                Star Rating <span className="text-[#C8202B] dark:text-[#F87171]">*</span>
              </span>
              <div
                className="inline-flex items-center gap-1.5"
                role="radiogroup"
                aria-label="Star rating"
              >
                {[1, 2, 3, 4, 5].map((starValue) => {
                  const selected = starValue <= editRating;
                  return (
                    <button
                      key={starValue}
                      type="button"
                      role="radio"
                      aria-checked={editRating === starValue}
                      aria-label={`${starValue} ${starValue === 1 ? 'star' : 'stars'}`}
                      disabled={isSavingEdit}
                      onClick={() => {
                        setEditRating(starValue);
                        if (editError) setEditError(null);
                      }}
                      className={cn(
                        'inline-flex h-10 w-10 items-center justify-center rounded-[10px] border transition-colors cursor-pointer',
                        selected
                          ? 'border-[#D5A83C]/60 bg-[#D5A83C]/12 text-[#D5A83C]'
                          : 'border-[#E2E8F0] bg-white text-[#94A3B8] hover:border-[#D5A83C]/45 dark:border-white/15 dark:bg-[#09172E] dark:text-[#64748B]',
                      )}
                    >
                      <Star
                        aria-hidden="true"
                        className={cn('h-5 w-5', selected && 'fill-[#D5A83C] text-[#D5A83C]')}
                      />
                    </button>
                  );
                })}
                <span className="ml-2 text-xs font-semibold text-[#475569] dark:text-[#B8C7DF] tabular-nums">
                  {editRating} / 5
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Textarea
                label="Review Text"
                value={editText}
                onChange={(e) => {
                  setEditText(e.target.value);
                  if (editError) setEditError(null);
                }}
                rows={4}
                maxLength={1000}
                required
                disabled={isSavingEdit}
              />
              <p className="text-right text-[11px] text-[#64748B] dark:text-[#859BB9] tabular-nums">
                {editText.trim().length} / 1000 characters
              </p>
            </div>

            {editError && (
              <div
                role="alert"
                className="rounded-[10px] border border-[#C8202B]/35 bg-[#C8202B]/10 p-3 text-xs font-medium text-[#C8202B] dark:border-[#F87171]/35 dark:bg-[#C8202B]/18 dark:text-[#FCA5A5]"
              >
                {editError}
              </div>
            )}

            <div className="flex justify-end gap-3 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSavingEdit}
                onClick={() => {
                  setEditTarget(null);
                  setEditError(null);
                }}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={isSavingEdit}>
                {isSavingEdit ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        )}
      </AdminModal>
    </div>
  );
}
