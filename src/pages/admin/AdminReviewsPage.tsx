import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RefreshCw, Star, Trash2, XCircle } from 'lucide-react';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useAdminAuth } from '@/src/context/AdminAuthContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import {
  deleteSupabaseReview,
  fetchAdminSupabaseReviews,
  moderateSupabaseReview,
} from '@/src/services/supabaseAcademyService';
import type { AdminModeratedReview, ReviewModerationStatus } from '@/src/types/admin';
import { cn } from '@/src/utils/cn';
import {
  AdminConfirmDialog,
  AdminEmptyState,
  AdminPageHeader,
  AdminStatusBadge,
} from '@/src/components/admin/AdminPrimitives';
import { useAdminToast } from '@/src/components/admin/AdminToastContext';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';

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
  const { user } = useAdminAuth();

  const [reviews, setReviews] = useState<AdminModeratedReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [reviewsSchemaMissing, setReviewsSchemaMissing] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('pending');
  const [moderatingId, setModeratingId] = useState<string | null>(null);
  const [deleteReviewTarget, setDeleteReviewTarget] = useState<AdminModeratedReview | null>(null);

  const canQuerySupabaseReviews = isBackendConnected && user?.authSource === 'supabase';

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
    </div>
  );
}
