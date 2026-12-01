import { useEffect, useState } from 'react';
import { Quote, Star } from 'lucide-react';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { fetchApprovedSupabaseReviews } from '@/src/services/supabaseAcademyService';
import type { PublicApprovedReview } from '@/src/types/admin';
import { cn } from '@/src/utils/cn';
import { RevealSection, StaggerGrid, StaggerItem } from '@/src/components/motion/MotionPrimitives';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { SectionHeader } from '@/src/components/ui/SectionHeader';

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

export function TestimonialsSection() {
  const { state, isBackendConnected } = useAcademyState();
  const [approvedReviews, setApprovedReviews] = useState<PublicApprovedReview[]>([]);

  useEffect(() => {
    if (!isBackendConnected) return;
    let active = true;
    void fetchApprovedSupabaseReviews().then((res) => {
      if (!active) return;
      if (res.ok && res.data) {
        setApprovedReviews(res.data);
      }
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

  if (displayItems.length === 0) {
    return null;
  }

  return (
    <RevealSection>
      <section aria-labelledby="testimonials-heading" className="space-y-8">
        <SectionHeader
          id="testimonials-heading"
          kicker="Testimonials & Reviews"
          title="Player & Guardian Perspectives"
          description="Approved feedback shared by SK Tape Ball Academy athletes and families."
          action={
            <Button to="/reviews" variant="outline" size="sm">
              View &amp; Submit Reviews
            </Button>
          }
        />

        <StaggerGrid className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {displayItems.slice(0, 6).map((item) => (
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
                  <p className="text-xs text-[#64748B] dark:text-[#7F95B8]">{item.metaLabel}</p>
                </div>
              </Card>
            </StaggerItem>
          ))}
        </StaggerGrid>
      </section>
    </RevealSection>
  );
}
