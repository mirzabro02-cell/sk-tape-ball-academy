import { useMemo, useState } from 'react';
import { Award } from 'lucide-react';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { cn } from '@/src/utils/cn';
import { sanitizeConfirmedText, sanitizeEditableCmsText } from '@/src/utils/validation';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { RevealSection, StaggerGrid, StaggerItem } from '@/src/components/motion/MotionPrimitives';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { MediaImage } from '@/src/components/ui/MediaImage';
import { PageHero } from '@/src/components/ui/PageHero';
import { SectionHeader } from '@/src/components/ui/SectionHeader';

export function AchievementsPage() {
  useDocumentTitle('Achievements');
  const { state } = useAcademyState();
  const { siteSettings, websiteSections } = state;
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const section = websiteSections.find((s) => s.id === 'achievements');
  const kicker = sanitizeEditableCmsText(section?.subheadline, 'Honors & Milestones');
  const title = sanitizeEditableCmsText(section?.headline, 'Achievements');
  const description = sanitizeEditableCmsText(
    section?.bodyNotes,
    'Leagues, tournaments, single-wicket events, and verified academy honors managed by SK Tape Ball Academy.',
  );

  const details = siteSettings.achievementsDetails;
  const leaguesOverview = sanitizeEditableCmsText(
    details.leaguesOverview,
    'The academy has organized and promoted multiple tape-ball leagues and tournaments, including SK Academy leagues and single-wicket events.',
  );

  const publishedAchievements = useMemo(
    () =>
      state.achievements.filter(
        (item) => item.published && Boolean(sanitizeConfirmedText(item.title)),
      ),
    [state.achievements],
  );

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(publishedAchievements.map((item) => item.category.trim()).filter(Boolean)),
    );
    return unique.length > 0 ? ['All', ...unique] : [];
  }, [publishedAchievements]);

  const visibleAchievements =
    selectedCategory === 'All'
      ? publishedAchievements
      : publishedAchievements.filter((item) => item.category.trim() === selectedCategory);

  const summaryItems = [
    {
      label: 'Specific Verified Titles, Results & Awards',
      value: sanitizeEditableCmsText(details.recordsStatus),
    },
    {
      label: 'Player Success Stories',
      value: sanitizeEditableCmsText(details.playerStoriesStatus),
    },
    {
      label: 'Partnerships / Affiliations',
      value: sanitizeEditableCmsText(details.partnershipsStatus),
    },
  ];

  return (
    <div>
      <PageHero
        pageKey="achievements"
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Achievements' }]}
        kicker={kicker}
        title={title}
        description={description}
      />

      <PageContainer className="mt-10 sm:mt-14 space-y-12 sm:space-y-14">
        <RevealSection>
          <section aria-labelledby="achievements-overview-heading" className="space-y-6">
            <SectionHeader
              id="achievements-overview-heading"
              kicker="Verified Background"
              title="Leagues, Tournaments & Official Records"
              description={leaguesOverview}
            />

            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {summaryItems.map((item) => (
                <Card key={item.label} padding="md" className="space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#C8202B] dark:text-[#D5A83C]">
                    {item.label}
                  </p>
                  <p className="text-sm sm:text-base font-semibold text-[#07152C] dark:text-white">
                    {item.value}
                  </p>
                </Card>
              ))}
            </div>
          </section>
        </RevealSection>

        {publishedAchievements.length > 0 && (
          <RevealSection>
            <section aria-labelledby="academy-achievements-heading" className="space-y-8">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                <SectionHeader
                  id="academy-achievements-heading"
                  kicker="Published Records"
                  title="Verified Academy Honors"
                />

                {categories.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5 rounded-[12px] border border-[#E2E8F0] bg-white p-1.5 w-fit dark:border-white/10 dark:bg-[#0F213B]">
                    {categories.map((category) => (
                      <button
                        key={category}
                        type="button"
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

              {visibleAchievements.length === 0 ? (
                <Card padding="lg" className="text-center space-y-3">
                  <p className="text-base font-bold text-[#07152C] dark:text-white">
                    No Published Honors in {selectedCategory}
                  </p>
                  <Button variant="outline" size="sm" onClick={() => setSelectedCategory('All')}>
                    Show All Categories
                  </Button>
                </Card>
              ) : (
                <StaggerGrid
                  key={selectedCategory}
                  className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
                >
                  {visibleAchievements.map((item) => (
                    <StaggerItem key={item.id}>
                      <Card
                        interactive
                        padding="sm"
                        className="h-full overflow-hidden flex flex-col"
                      >
                        {item.imagePath && (
                          <div className="aspect-[16/10] w-full overflow-hidden rounded-[12px] bg-[#07152C]">
                            <MediaImage
                              src={item.imagePath}
                              alt={item.title}
                              transform={item.imageTransform}
                              fallbackLabel={item.title}
                              className="h-full w-full"
                            />
                          </div>
                        )}
                        <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#C8202B] dark:text-[#D5A52B]">
                              <span>
                                {item.category}
                                {item.datePlaceholder ? ` · ${item.datePlaceholder}` : ''}
                              </span>
                              <Award className="h-4 w-4 shrink-0 text-[#8B6508] dark:text-[#D5A52B]" aria-hidden="true" />
                            </div>
                            <h3 className="text-lg font-bold text-[#07152C] dark:text-white">
                              {item.title}
                            </h3>
                            {item.playerName && (
                              <p className="text-xs font-semibold text-[#07152C]/80 dark:text-[#E2E8F0]">
                                Recipient: {item.playerName}
                              </p>
                            )}
                            <p className="text-sm leading-relaxed text-[#475569] dark:text-[#B4C4DC]">
                              {item.description}
                            </p>
                          </div>
                        </div>
                      </Card>
                    </StaggerItem>
                  ))}
                </StaggerGrid>
              )}
            </section>
          </RevealSection>
        )}
      </PageContainer>
    </div>
  );
}
