import { useEffect, useMemo, useState } from 'react';
import { HelpCircle, Search, X } from 'lucide-react';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { cn } from '@/src/utils/cn';
import { sanitizeEditableCmsText } from '@/src/utils/validation';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { RevealSection } from '@/src/components/motion/MotionPrimitives';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { FaqAccordion } from '@/src/components/ui/FaqAccordion';
import { PageHero } from '@/src/components/ui/PageHero';

export function FaqsPage() {
  useDocumentTitle('FAQs');
  const { state } = useAcademyState();
  const { websiteSections, faqs } = state;

  const section = websiteSections.find((s) => s.id === 'faqs');
  const kicker = sanitizeEditableCmsText(section?.subheadline, 'Help & Academy Information');
  const title = sanitizeEditableCmsText(section?.headline, 'Frequently Asked Questions');
  const description = sanitizeEditableCmsText(
    section?.bodyNotes,
    'Confirmed academy details and answers covering admissions, training programs, matches, and policies.',
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const publishedFaqs = useMemo(
    () =>
      faqs.filter(
        (item) =>
          item.published !== false && Boolean(item.question.trim()) && Boolean(item.answer.trim()),
      ),
    [faqs],
  );

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(publishedFaqs.map((item) => item.category.trim()).filter(Boolean)),
    );
    return unique.length > 0 ? ['All', ...unique] : [];
  }, [publishedFaqs]);

  useEffect(() => {
    if (selectedCategory !== 'All' && !categories.includes(selectedCategory)) {
      setSelectedCategory('All');
    }
  }, [selectedCategory, categories]);

  const filteredFaqs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return publishedFaqs.filter((item) => {
      const matchesCategory =
        selectedCategory === 'All' || item.category.trim() === selectedCategory;
      const matchesSearch =
        !query ||
        item.question.toLowerCase().includes(query) ||
        item.answer.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [publishedFaqs, searchQuery, selectedCategory]);

  return (
    <div>
      <PageHero
        pageKey="faqs"
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'FAQs' }]}
        kicker={kicker}
        title={title}
        description={description}
      />

      <PageContainer className="mt-10 sm:mt-14 space-y-10">
        {publishedFaqs.length === 0 ? (
          <div className="rounded-[18px] border border-[#E2E8F0] bg-white px-6 py-9 sm:px-10 sm:py-11 shadow-[var(--shadow-card)] dark:border-white/12 dark:bg-gradient-to-b dark:from-[#102342] dark:to-[#09172E]">
            <div className="mx-auto flex max-w-md flex-col items-center text-center space-y-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-[#D5A83C]/45 bg-[#07152C] text-[#D5A83C]">
                <HelpCircle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#07152C] dark:text-white">
                  No FAQs Published Yet
                </h2>
                <p className="text-sm leading-relaxed text-[#475569] dark:text-[#C8D5E8]">
                  Frequently asked questions will appear here once published by academy
                  administration.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <>
            <RevealSection>
              <section aria-label="FAQ Search and Filters" className="space-y-5">
                <div className="relative max-w-2xl">
                  <Search
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B] dark:text-[#7F95B8]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Search frequently asked questions"
                    placeholder="Search questions by keyword..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-[52px] w-full rounded-[10px] border border-[#E2E8F0] bg-white pl-11 pr-11 text-sm text-[#07152C] placeholder:text-[#64748B]/75 focus:outline-none focus:ring-2 focus:ring-[#D5A52B]/60 focus:border-[#07152C] dark:border-white/15 dark:bg-[#0F213B] dark:text-white dark:placeholder:text-[#7F95B8] dark:focus:border-[#D5A52B]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear FAQ search"
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#64748B] hover:bg-[#F5F7FA] hover:text-[#07152C] dark:text-[#7F95B8] dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {categories.length > 1 && (
                  <div
                    role="tablist"
                    aria-label="Filter FAQs by category"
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
              </section>
            </RevealSection>

            <RevealSection>
              <section aria-label="FAQ Results" className="space-y-4">
                {filteredFaqs.length === 0 ? (
                  <Card padding="lg" className="text-center space-y-3">
                    <p className="text-base font-bold text-[#07152C] dark:text-white">
                      No Matching Questions Found
                    </p>
                    <p className="text-sm text-[#475569] dark:text-[#B4C4DC]">
                      Try a broader search term or reset filters to view all published FAQs.
                    </p>
                    <div className="pt-1 flex justify-center gap-3">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSearchQuery('');
                          setSelectedCategory('All');
                        }}
                      >
                        Reset Search &amp; Filters
                      </Button>
                      <Button to="/contact" variant="primary" size="sm">
                        Ask via Contact Form
                      </Button>
                    </div>
                  </Card>
                ) : (
                  <>
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#7F95B8]">
                      Showing{' '}
                      <span className="font-bold text-[#07152C] dark:text-white tabular-nums">
                        {filteredFaqs.length}
                      </span>{' '}
                      {filteredFaqs.length === 1 ? 'question' : 'questions'}
                    </p>
                    <FaqAccordion items={filteredFaqs} defaultOpenIndex={0} />
                  </>
                )}
              </section>
            </RevealSection>
          </>
        )}
      </PageContainer>
    </div>
  );
}
