import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Quote, Star } from 'lucide-react';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import {
  fetchApprovedSupabaseReviews,
  submitPublicSupabaseReview,
} from '@/src/services/supabaseAcademyService';
import type { PublicApprovedReview } from '@/src/types/admin';
import { cn } from '@/src/utils/cn';
import { containsUnsafeHtml } from '@/src/utils/validation';
import { StaggerGrid, StaggerItem } from '@/src/components/motion/MotionPrimitives';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { PageHero } from '@/src/components/ui/PageHero';
import { SectionHeader } from '@/src/components/ui/SectionHeader';
import { Textarea } from '@/src/components/ui/Textarea';

interface DisplayReviewCard {
  key: string;
  authorName: string;
  metaLabel: string;
  content: string;
  rating: number | null;
}

function formatReviewDate(iso: string): string {
  if (!iso) return 'Verified Review';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Verified Review';
  return parsed.toLocaleDateString('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function ReviewsPage() {
  useDocumentTitle('Academy Reviews');
  const { state, isBackendConnected } = useAcademyState();

  const [approvedReviews, setApprovedReviews] = useState<PublicApprovedReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);

  const [reviewerName, setReviewerName] = useState('');
  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [reviewText, setReviewText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitConfirmed, setSubmitConfirmed] = useState(false);

  useEffect(() => {
    if (!isBackendConnected) return;
    let active = true;
    setReviewsLoading(true);
    void fetchApprovedSupabaseReviews().then((res) => {
      if (!active) return;
      if (res.ok && res.data) {
        setApprovedReviews(res.data);
      }
      setReviewsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [isBackendConnected]);

  const approvedTestimonials = state.testimonials.filter(
    (item) => item.published && item.approvalStatus === 'Approved',
  );

  const displayItems: DisplayReviewCard[] = [
    ...approvedReviews.map((rev) => ({
      key: `review-${rev.id}`,
      authorName: rev.reviewerName,
      metaLabel: formatReviewDate(rev.createdAt),
      content: rev.reviewText,
      rating: rev.rating,
    })),
    ...approvedTestimonials.map((item) => ({
      key: `testimonial-${item.id}`,
      authorName: item.authorName,
      metaLabel: item.authorRole,
      content: item.content,
      rating: null,
    })),
  ];

  const activeStarPreview = hoverRating || rating;

  async function handleReviewSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    setSubmitConfirmed(false);

    const cleanName = reviewerName.trim();
    const cleanReview = reviewText.trim();

    if (cleanName.length < 2 || cleanName.length > 80) {
      setSubmitError('Please enter your name (2 to 80 characters).');
      return;
    }
    if (rating < 1 || rating > 5) {
      setSubmitError('Please select a star rating from 1 to 5.');
      return;
    }
    if (cleanReview.length < 10 || cleanReview.length > 1000) {
      setSubmitError('Please write a review between 10 and 1000 characters.');
      return;
    }
    if (containsUnsafeHtml([cleanName, cleanReview])) {
      setSubmitError('HTML tags (< or >) are not permitted.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await submitPublicSupabaseReview({
        reviewerName: cleanName,
        rating,
        reviewText: cleanReview,
      });

      if (!res.ok) {
        setSubmitError(res.error ?? 'Unable to submit your review right now.');
        return;
      }

      setReviewerName('');
      setRating(0);
      setHoverRating(0);
      setReviewText('');
      setSubmitConfirmed(true);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <PageHero
        pageKey="reviews"
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Reviews' }]}
        kicker="Player & Guardian Feedback"
        title="Academy Reviews"
        description="Read approved feedback from SK Tape Ball Academy players and families, or share your own training experience for administrator review."
      />

      <PageContainer className="mt-10 sm:mt-14 space-y-12 sm:space-y-14">
        <section aria-labelledby="approved-reviews-heading" className="space-y-6">
          <SectionHeader
            id="approved-reviews-heading"
            kicker="Verified Community Feedback"
            title="Approved Reviews"
            description="Only reviews approved by academy administrators are displayed publicly."
          />

          {reviewsLoading && displayItems.length === 0 ? (
            <Card padding="md" tone="muted">
              <p className="text-sm text-[#475569] dark:text-[#B8C7DF]">
                Loading approved reviews...
              </p>
            </Card>
          ) : displayItems.length === 0 ? (
            <Card padding="md" tone="muted">
              <p className="text-sm text-[#475569] dark:text-[#B8C7DF]">
                No approved reviews are published yet. Use the form below to submit feedback for
                administrator approval.
              </p>
            </Card>
          ) : (
            <StaggerGrid className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {displayItems.map((item) => (
                <StaggerItem key={item.key}>
                  <Card padding="lg" className="h-full flex flex-col justify-between gap-6">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <Quote
                          className="h-6 w-6 text-[#8B6508] dark:text-[#D5A52B]"
                          aria-hidden="true"
                        />
                        {item.rating !== null && (
                          <div
                            className="inline-flex items-center gap-1"
                            aria-label={`Rated ${item.rating} out of 5 stars`}
                          >
                            {[1, 2, 3, 4, 5].map((starValue) => (
                              <Star
                                key={starValue}
                                aria-hidden="true"
                                className={cn(
                                  'h-4 w-4',
                                  starValue <= item.rating!
                                    ? 'fill-[#D5A83C] text-[#D5A83C]'
                                    : 'text-[#CBD5E1] dark:text-white/20',
                                )}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                      <p className="text-sm leading-relaxed text-[#07152C] dark:text-[#E2E8F0]">
                        {item.content}
                      </p>
                    </div>

                    <div className="border-t border-[#E2E8F0] pt-4 dark:border-white/10">
                      <p className="text-sm font-bold text-[#07152C] dark:text-white">
                        {item.authorName}
                      </p>
                      <p className="text-xs text-[#64748B] dark:text-[#7F95B8]">
                        {item.metaLabel}
                      </p>
                    </div>
                  </Card>
                </StaggerItem>
              ))}
            </StaggerGrid>
          )}
        </section>

        <section aria-labelledby="submit-review-heading">
          <Card padding="lg" className="space-y-5">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C8202B] dark:text-[#D5A52B]">
                Share Your Experience
              </p>
              <h2
                id="submit-review-heading"
                className="text-xl font-bold text-[#07152C] dark:text-white"
              >
                Submit a Review
              </h2>
              <p className="text-sm text-[#475569] dark:text-[#B8C7DF]">
                New submissions are saved for moderation and remain hidden from public pages until
                an academy administrator approves them.
              </p>
            </div>

            {submitConfirmed && (
              <div
                role="status"
                className="flex items-start gap-3 rounded-[12px] border border-emerald-600/25 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-400/25 dark:bg-emerald-950/35 dark:text-emerald-200"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300"
                  aria-hidden="true"
                />
                <p>
                  Your review has been submitted for approval. It will remain hidden publicly until
                  reviewed and approved by an academy administrator.
                </p>
              </div>
            )}

            <form onSubmit={(e) => void handleReviewSubmit(e)} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-end">
                <Input
                  label="Your Name"
                  value={reviewerName}
                  onChange={(e) => {
                    setReviewerName(e.target.value);
                    if (submitConfirmed) setSubmitConfirmed(false);
                  }}
                  placeholder="Enter your name"
                  maxLength={80}
                  required
                />

                <div className="flex flex-col gap-1.5">
                  <span className="flex items-center gap-1 text-sm font-semibold text-[#07152C] dark:text-[#E2E8F0]">
                    <span>Star Rating</span>
                    <span className="text-[#C8202B] dark:text-[#F87171]" aria-hidden="true">
                      *
                    </span>
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Star rating"
                    className="flex h-[48px] items-center justify-between rounded-[10px] border border-[#CBD5E1] bg-white px-4 dark:border-white/15 dark:bg-[#09172E]"
                    onMouseLeave={() => setHoverRating(0)}
                  >
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((starValue) => {
                        const active = starValue <= activeStarPreview;
                        return (
                          <button
                            key={starValue}
                            type="button"
                            role="radio"
                            aria-checked={rating === starValue}
                            aria-label={`${starValue} ${starValue === 1 ? 'star' : 'stars'}`}
                            onMouseEnter={() => setHoverRating(starValue)}
                            onClick={() => {
                              setRating(starValue);
                              if (submitConfirmed) setSubmitConfirmed(false);
                            }}
                            className="cursor-pointer rounded-md p-1 transition-transform duration-100 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5A83C]"
                          >
                            <Star
                              aria-hidden="true"
                              className={cn(
                                'h-5 w-5 transition-colors',
                                active
                                  ? 'fill-[#D5A83C] text-[#D5A83C]'
                                  : 'text-[#94A3B8] dark:text-[#64748B]',
                              )}
                            />
                          </button>
                        );
                      })}
                    </div>
                    <span className="text-xs font-medium text-[#64748B] dark:text-[#859BB9] tabular-nums">
                      {rating > 0 ? `${rating} / 5` : 'Select 1–5'}
                    </span>
                  </div>
                </div>
              </div>

              <Textarea
                label="Your Review"
                value={reviewText}
                onChange={(e) => {
                  setReviewText(e.target.value);
                  if (submitConfirmed) setSubmitConfirmed(false);
                }}
                placeholder="Write your review (minimum 10 characters)..."
                rows={4}
                maxLength={1000}
                required
              />

              {submitError && (
                <p role="alert" className="text-xs font-semibold text-[#C8202B] dark:text-[#FCA5A5]">
                  {submitError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-[#64748B] dark:text-[#859BB9]">
                  No email or phone number is collected. Submissions remain pending until approved.
                </p>
                <Button type="submit" variant="primary" size="md" loading={isSubmitting}>
                  {isSubmitting ? 'Submitting...' : 'Submit Review'}
                </Button>
              </div>
            </form>
          </Card>
        </section>
      </PageContainer>
    </div>
  );
}
