import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Newspaper, Tag, X } from 'lucide-react';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import type { AdminBlogPost } from '@/src/types/admin';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { useScrollLock } from '@/src/hooks/useScrollLock';
import { cn } from '@/src/utils/cn';
import { sanitizeEditableCmsText } from '@/src/utils/validation';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { RevealSection, StaggerGrid, StaggerItem } from '@/src/components/motion/MotionPrimitives';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { MediaImage } from '@/src/components/ui/MediaImage';
import { PageHero } from '@/src/components/ui/PageHero';
import { SectionHeader } from '@/src/components/ui/SectionHeader';

export function UpdatesPage() {
  useDocumentTitle('Updates & News');
  const { state } = useAcademyState();
  const { websiteSections } = state;

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activePost, setActivePost] = useState<AdminBlogPost | null>(null);

  const section = websiteSections.find((s) => s.id === 'blog');
  const kicker = sanitizeEditableCmsText(section?.subheadline, 'Official Announcements');
  const title = sanitizeEditableCmsText(section?.headline, 'Updates & News');
  const description = sanitizeEditableCmsText(
    section?.bodyNotes,
    'Official announcements, training updates, and notices published by SK Tape Ball Academy.',
  );

  useScrollLock(Boolean(activePost));

  useEffect(() => {
    if (!activePost) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActivePost(null);
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [activePost]);

  const publishedPosts = useMemo(
    () => state.blogPosts.filter((post) => post.status === 'Published'),
    [state.blogPosts],
  );

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(publishedPosts.map((post) => post.category.trim()).filter(Boolean)),
    );
    return unique.length > 0 ? ['All', ...unique] : [];
  }, [publishedPosts]);

  const visiblePosts =
    selectedCategory === 'All'
      ? publishedPosts
      : publishedPosts.filter((post) => post.category.trim() === selectedCategory);

  return (
    <div>
      <PageHero
        pageKey="updates"
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Updates & News' }]}
        kicker={kicker}
        title={title}
        description={description}
        actions={
          <>
            <Button to="/matches" variant="primary" size="lg" shape="pill">
              Matches &amp; Results
            </Button>
            <Button to="/register" variant="outlineLight" size="lg" shape="pill">
              Register Now
            </Button>
          </>
        }
      />

      <PageContainer className="mt-10 sm:mt-14 space-y-12">
        <RevealSection>
          <section aria-labelledby="updates-listing-heading" className="space-y-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <SectionHeader
                id="updates-listing-heading"
                kicker="Published Notices"
                title="Latest Academy Announcements"
                description="Verified announcements and bulletins published by academy administration."
              />

              {categories.length > 1 && (
                <div
                  role="tablist"
                  aria-label="Filter updates by category"
                  className="flex flex-wrap items-center gap-1.5 rounded-[12px] border border-[#E2E8F0] bg-white p-1.5 w-fit dark:border-white/10 dark:bg-[#0F213B]"
                >
                  {categories.map((category) => (
                    <button
                      key={category}
                      type="button"
                      role="tab"
                      aria-selected={selectedCategory === category}
                      onClick={() => setSelectedCategory(category)}
                      className={cn(
                        'rounded-[8px] px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                        selectedCategory === category
                          ? 'bg-[#07152C] text-white dark:bg-[#D5A52B] dark:text-[#07152C]'
                          : 'text-[#64748B] hover:text-[#07152C] hover:bg-[#F5F7FA] dark:text-[#B4C4DC] dark:hover:text-white dark:hover:bg-white/5',
                      )}
                    >
                      {category}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {publishedPosts.length === 0 ? (
              <div className="rounded-[18px] border border-[#E2E8F0] bg-white px-6 py-9 sm:px-10 sm:py-11 shadow-[var(--shadow-card)] dark:border-white/12 dark:bg-gradient-to-b dark:from-[#102342] dark:to-[#09172E]">
                <div className="mx-auto flex max-w-md flex-col items-center text-center space-y-3.5">
                  <div className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-[#D5A83C]/45 bg-[#07152C] text-[#D5A83C]">
                    <Newspaper className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-lg sm:text-xl font-bold tracking-tight text-[#07152C] dark:text-white">
                      No Published Announcements Yet
                    </h3>
                    <p className="text-sm leading-relaxed text-[#475569] dark:text-[#C8D5E8]">
                      Official academy notices and training updates will appear here once published
                      by academy administration.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <StaggerGrid
                key={selectedCategory}
                className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
              >
                {visiblePosts.map((post) => (
                  <StaggerItem key={post.id}>
                    <Card interactive padding="sm" className="h-full overflow-hidden flex flex-col">
                      {post.featuredImage && (
                        <div className="aspect-[16/10] w-full overflow-hidden rounded-[12px] bg-[#07152C]">
                          <MediaImage
                            src={post.featuredImage}
                            alt={post.title}
                            transform={post.imageTransform}
                            fallbackLabel={post.title}
                            className="h-full w-full"
                          />
                        </div>
                      )}
                      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#C8202B] dark:text-[#D5A52B]">
                            <span>{post.category}</span>
                            {post.updatedLabel && (
                              <span className="inline-flex items-center gap-1 text-[#64748B] dark:text-[#7F95B8]">
                                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                                {post.updatedLabel}
                              </span>
                            )}
                          </div>
                          <h3 className="text-lg font-bold text-[#07152C] dark:text-white">
                            {post.title}
                          </h3>
                          <p className="text-sm leading-relaxed text-[#475569] dark:text-[#B4C4DC] line-clamp-3">
                            {post.bodyText}
                          </p>
                        </div>

                        <div className="border-t border-[#E2E8F0] pt-3 flex items-center justify-between gap-3 dark:border-white/10">
                          <Button
                            variant="outline"
                            size="sm"
                            fullWidth
                            onClick={() => setActivePost(post)}
                          >
                            Read Update
                          </Button>
                        </div>
                      </div>
                    </Card>
                  </StaggerItem>
                ))}
              </StaggerGrid>
            )}
          </section>
        </RevealSection>
      </PageContainer>

      {activePost &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activePost.title}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#050D1B]/85 p-3 sm:p-6 backdrop-blur-xs"
            onClick={() => setActivePost(null)}
          >
            <div
              onClick={(event) => event.stopPropagation()}
              className="flex max-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-[18px] border border-white/15 bg-white shadow-2xl dark:bg-[#0F213B]"
            >
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-5 py-4 sm:px-6 dark:border-white/10 dark:bg-[#0F213B]">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#C8202B] dark:text-[#D5A52B] truncate">
                    {activePost.category}
                    {activePost.updatedLabel ? ` · ${activePost.updatedLabel}` : ''}
                  </p>
                  <h2 className="text-lg sm:text-xl font-bold text-[#07152C] dark:text-white truncate">
                    {activePost.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePost(null)}
                  aria-label="Close update article"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[#CBD5E1] text-[#07152C] hover:bg-[#F5F7FA] dark:border-white/20 dark:text-white dark:hover:bg-[#162B4D] cursor-pointer"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="overflow-y-auto">
                {activePost.featuredImage && (
                  <div className="flex items-center justify-center bg-[#050D1B] p-2 sm:p-4">
                    <img
                      src={activePost.featuredImage}
                      alt={activePost.title}
                      referrerPolicy="no-referrer"
                      className="block max-h-[45dvh] w-auto max-w-full object-contain"
                    />
                  </div>
                )}

                <div className="p-5 sm:p-6 space-y-4">
                  {activePost.bodyText
                    .split(/\n+/)
                    .map((paragraph) => paragraph.trim())
                    .filter(Boolean)
                    .map((paragraph, index) => (
                      <p
                        key={index}
                        className="text-sm sm:text-base leading-relaxed text-[#475569] dark:text-[#B4C4DC]"
                      >
                        {paragraph}
                      </p>
                    ))}

                  {activePost.tags.length > 0 && (
                    <div className="border-t border-[#E2E8F0] pt-4 flex flex-wrap items-center gap-2 dark:border-white/10">
                      <Tag className="h-3.5 w-3.5 text-[#8B6508] dark:text-[#D5A52B]" aria-hidden="true" />
                      <span className="text-xs text-[#64748B] dark:text-[#7F95B8]">
                        {activePost.tags.join(' · ')}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
