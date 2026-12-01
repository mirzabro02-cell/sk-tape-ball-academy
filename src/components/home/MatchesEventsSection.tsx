import { useState } from 'react';
import { ArrowRight, CalendarDays, MapPin } from 'lucide-react';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { isVerifiedPublishedMatch, sanitizeVerifiedMatchField } from '@/src/utils/matches';
import { MatchImageFrame } from '@/src/components/matches/MatchImageFrame';
import { RevealSection, StaggerGrid, StaggerItem } from '@/src/components/motion/MotionPrimitives';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { SectionHeader } from '@/src/components/ui/SectionHeader';

type MatchTab = 'all' | 'upcoming' | 'results' | 'events';

export function MatchesEventsSection() {
  const { state } = useAcademyState();
  const [activeTab, setActiveTab] = useState<MatchTab>('all');
  const sectionMeta = state.websiteSections.find((s) => s.id === 'matches');

  const verifiedMatches = state.matches.filter(isVerifiedPublishedMatch);

  if (verifiedMatches.length === 0) {
    return null;
  }

  const filteredMatches = verifiedMatches.filter((m) => {
    if (activeTab === 'upcoming') return m.status === 'Upcoming';
    if (activeTab === 'results') return m.status === 'Completed';
    if (activeTab === 'events') {
      return m.matchType === 'Night Tape Ball Event' || m.matchType === 'Inter-Batch Challenge';
    }
    return true;
  });

  const visibleMatches = filteredMatches.slice(0, 4);

  const tabs: { id: MatchTab; label: string }[] = [
    { id: 'all', label: 'All Fixtures' },
    { id: 'upcoming', label: 'Upcoming Matches' },
    { id: 'results', label: 'Recent Results' },
    { id: 'events', label: 'Tournaments' },
  ];

  return (
    <RevealSection>
      <section aria-labelledby="matches-events-heading" className="space-y-7">
        <SectionHeader
          id="matches-events-heading"
          kicker="Competitions & Events"
          title={sectionMeta?.headline || 'Matches & Results'}
          description={
            sectionMeta?.subheadline ||
            'Leagues, tournaments, single-wicket competitions, and team matches organized by SK Tape Ball Academy.'
          }
          action={
            <Button to="/matches" variant="outline" shape="pill">
              <span>{sectionMeta?.ctaLabel || 'Matches & Results'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          }
        />

        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Match categories">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-[10px] px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#D5A83C] text-[#050D1B] shadow-[0_6px_16px_-6px_rgba(213,168,60,0.55)]'
                      : 'border border-[#E2E8F0] bg-white text-[#07152C] hover:border-[#D5A83C]/60 dark:border-white/12 dark:bg-[#0F213B] dark:text-white/85 dark:hover:border-[#D5A83C]/55'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {visibleMatches.length === 0 ? (
            <Card padding="lg" className="text-center space-y-2">
              <p className="text-sm font-bold text-[#07152C] dark:text-white">
                No matches in this category yet
              </p>
              <Button variant="outline" size="sm" onClick={() => setActiveTab('all')}>
                Show All Matches
              </Button>
            </Card>
          ) : (
            <StaggerGrid className="space-y-3">
              {visibleMatches.map((eventItem) => {
                const summary = sanitizeVerifiedMatchField(eventItem.resultSummary);

                return (
                  <StaggerItem key={eventItem.id}>
                    <Card
                      interactive
                      padding="md"
                      className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <MatchImageFrame
                          src={eventItem.imagePath}
                          alt={eventItem.title}
                          transform={eventItem.imageTransform}
                          compact
                          className="h-16 w-24 sm:h-20 sm:w-32 shrink-0 rounded-[12px]"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#C8202B] dark:text-[#D5A83C]">
                            <span>{eventItem.matchType}</span>
                            <span aria-hidden="true">·</span>
                            <span>{eventItem.status}</span>
                          </div>
                          <h3 className="text-base sm:text-lg font-bold text-[#07152C] dark:text-white truncate">
                            {eventItem.academyTeam} vs {eventItem.opponentTeam}
                          </h3>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B] dark:text-[#A3B4CC]">
                            <span className="inline-flex items-center gap-1.5">
                              <CalendarDays className="h-3.5 w-3.5 text-[#8B6508] dark:text-[#D5A83C]" aria-hidden="true" />
                              {eventItem.datePlaceholder}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin className="h-3.5 w-3.5 text-[#8B6508] dark:text-[#D5A83C]" aria-hidden="true" />
                              {eventItem.locationPlaceholder}
                            </span>
                            {summary && (
                              <span className="text-[#475569] dark:text-[#C2D0E3]">{summary}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0">
                        <Button to={`/matches/${eventItem.id}`} variant="primary" size="sm" shape="pill">
                          <span>View Details</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </Card>
                  </StaggerItem>
                );
              })}
            </StaggerGrid>
          )}
        </div>
      </section>
    </RevealSection>
  );
}
