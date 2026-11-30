import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Crosshair,
  Flame,
  MapPin,
  Trophy,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import type { MatchRecordStatus } from '@/src/types/admin';
import { cn } from '@/src/utils/cn';
import { isVerifiedPublishedMatch, sanitizeVerifiedMatchField } from '@/src/utils/matches';
import { sanitizeConfirmedText } from '@/src/utils/validation';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { RevealSection, StaggerGrid, StaggerItem } from '@/src/components/motion/MotionPrimitives';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { buildMediaTransformStyle } from '@/src/components/ui/MediaImage';
import { SectionHeader } from '@/src/components/ui/SectionHeader';

const MATCH_FILTERS: Array<'All' | MatchRecordStatus> = ['All', 'Upcoming', 'Completed'];

const MATCH_ACTIVITIES = [
  {
    code: '01',
    icon: Trophy,
    title: 'Leagues',
    description:
      'Organized tape-ball cricket leagues giving academy players structured competitive match experience.',
  },
  {
    code: '02',
    icon: Flame,
    title: 'Tournaments',
    description:
      'Promoted and organized tape-ball tournaments where players compete and test their game.',
  },
  {
    code: '03',
    icon: Crosshair,
    title: 'Single-Wicket Competitions',
    description:
      'Focused single-wicket events testing individual batting, bowling, and composure under pressure.',
  },
  {
    code: '04',
    icon: Users,
    title: 'Team Matches',
    description:
      'Team matches applying fitness, batting, bowling, and fielding skills in live match situations.',
  },
] as const;

export function MatchesPage() {
  useDocumentTitle('Matches & Results');
  const { state } = useAcademyState();
  const { siteSettings } = state;
  const prefersReduced = useReducedMotion();
  const [filter, setFilter] = useState<'All' | MatchRecordStatus>('All');
  const [heroBgError, setHeroBgError] = useState(false);

  const matchesHeroBg = siteSettings.pageHeroBackgrounds?.matches;
  const matchesHeroBgSrc = matchesHeroBg?.src?.trim() || null;

  useEffect(() => {
    setHeroBgError(false);
  }, [matchesHeroBgSrc]);

  const hasHeroBg = Boolean(matchesHeroBgSrc) && !heroBgError;
  const academyName = sanitizeConfirmedText(siteSettings.academyName) || 'SK Tape Ball Academy';

  const verifiedMatches = state.matches.filter(isVerifiedPublishedMatch);
  const filteredMatches = verifiedMatches.filter((m) => filter === 'All' || m.status === filter);

  return (
    <div>
      {/* Full-Bleed Edge-to-Edge Hero Directly Beneath Navigation */}
      <section
        aria-labelledby="matches-hero-heading"
        className="relative w-full overflow-hidden border-b border-white/10 bg-gradient-to-br from-[#07152C] via-[#101D35] to-[#050D1B] text-white"
      >
        {hasHeroBg && matchesHeroBgSrc ? (
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <img
              src={matchesHeroBgSrc}
              alt=""
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setHeroBgError(true)}
              style={buildMediaTransformStyle(matchesHeroBg?.transform)}
              className="h-full w-full"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#050D1B]/95 via-[#07152C]/82 to-[#07152C]/45 sm:via-[#07152C]/72 sm:to-[#07152C]/30" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#050D1B]/80 via-transparent to-[#07152C]/35" />
          </div>
        ) : (
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#D5A83C]/14 blur-3xl" />
            <div className="absolute -left-24 -bottom-24 h-64 w-64 rounded-full bg-[#1E3F73]/30 blur-3xl" />
            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#D5A83C]/60 to-transparent" />
          </div>
        )}

        <PageContainer className="relative z-10 flex min-h-[300px] sm:min-h-[360px] lg:min-h-[390px] items-center py-12 sm:py-16">
          <div className="max-w-2xl space-y-4">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-xs font-medium text-[#C8D5E8]"
            >
              <Link to="/" className="hover:text-[#D5A83C] transition-colors">
                Home
              </Link>
              <span aria-hidden="true" className="text-white/40">
                /
              </span>
              <span className="text-[#D5A83C] font-semibold">Matches &amp; Results</span>
            </nav>

            <h1
              id="matches-hero-heading"
              className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-extrabold uppercase leading-[0.98] tracking-tight text-white [text-wrap:balance] drop-shadow-[0_2px_14px_rgba(5,13,27,0.65)]"
            >
              Matches &amp; Results
            </h1>

            <p className="max-w-xl text-sm sm:text-base lg:text-[17px] leading-relaxed text-[#E2E8F0] drop-shadow-[0_1px_8px_rgba(5,13,27,0.6)]">
              Leagues, tournaments, single-wicket competitions, and team matches organized at{' '}
              {academyName}.
            </p>
          </div>
        </PageContainer>
      </section>

      <PageContainer className="mt-10 sm:mt-14 space-y-12 sm:space-y-14">
        {/* Verified Published Matches & Results — shown ONLY when complete, verified records exist */}
        {verifiedMatches.length > 0 && (
          <RevealSection>
            <section aria-labelledby="matches-directory-heading" className="space-y-7">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <SectionHeader
                  id="matches-directory-heading"
                  kicker="Published Records"
                  title="Academy Matches & Results"
                />

                <div
                  role="tablist"
                  aria-label="Filter matches by status"
                  className="flex flex-wrap items-center gap-1.5 rounded-[12px] border border-[#E2E8F0] bg-white p-1.5 w-fit dark:border-white/10 dark:bg-[#0F213B]"
                >
                  {MATCH_FILTERS.map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={filter === tab}
                      onClick={() => setFilter(tab)}
                      className={cn(
                        'rounded-[8px] px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                        filter === tab
                          ? 'bg-[#07152C] text-white dark:bg-[#D5A52B] dark:text-[#07152C]'
                          : 'text-[#64748B] hover:text-[#07152C] hover:bg-[#F5F7FA] dark:text-[#B4C4DC] dark:hover:text-white dark:hover:bg-white/5',
                      )}
                    >
                      {tab === 'All' ? 'All Matches' : tab}
                    </button>
                  ))}
                </div>
              </div>

              {filteredMatches.length === 0 ? (
                <Card tone="muted" padding="lg" className="text-center space-y-3">
                  <p className="text-base font-bold text-[#07152C] dark:text-white">
                    No {filter} Matches Listed
                  </p>
                  <Button variant="outline" size="sm" onClick={() => setFilter('All')}>
                    View All Matches
                  </Button>
                </Card>
              ) : (
                <StaggerGrid
                  key={filter}
                  className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
                >
                  {filteredMatches.map((match) => {
                    const academyScore = sanitizeVerifiedMatchField(match.academyScore);
                    const opponentScore = sanitizeVerifiedMatchField(match.opponentScore);
                    const resultSummary = sanitizeVerifiedMatchField(match.resultSummary);

                    return (
                      <StaggerItem key={match.id}>
                        <Card
                          interactive
                          padding="lg"
                          className="h-full flex flex-col justify-between gap-4"
                        >
                          <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-bold uppercase tracking-wider text-[#C8202B] dark:text-[#D5A52B]">
                                {match.matchType} · {match.status}
                              </span>
                            </div>

                            <h2 className="text-lg font-bold text-[#07152C] dark:text-white">
                              {match.title}
                            </h2>
                            <p className="text-sm font-medium text-[#07152C] dark:text-[#E2E8F0]">
                              {match.academyTeam} vs {match.opponentTeam}
                            </p>

                            {(academyScore || opponentScore) && (
                              <div className="rounded-[10px] border border-[#E2E8F0] bg-[#F5F7FA] p-3 text-xs space-y-1 text-[#07152C] dark:border-white/10 dark:bg-[#07152C] dark:text-[#E2E8F0]">
                                {academyScore && (
                                  <p>
                                    {match.academyTeam}: {academyScore}
                                  </p>
                                )}
                                {opponentScore && (
                                  <p>
                                    {match.opponentTeam}: {opponentScore}
                                  </p>
                                )}
                              </div>
                            )}

                            {resultSummary && (
                              <p className="text-sm leading-relaxed text-[#475569] dark:text-[#B4C4DC]">
                                {resultSummary}
                              </p>
                            )}
                          </div>

                          <div className="border-t border-[#E2E8F0] pt-4 space-y-3 dark:border-white/10">
                            <div className="space-y-1.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                              <p className="flex items-center gap-2">
                                <CalendarDays
                                  className="h-3.5 w-3.5 text-[#07152C] dark:text-[#D5A52B]"
                                  aria-hidden="true"
                                />
                                <span>{match.datePlaceholder}</span>
                              </p>
                              <p className="flex items-center gap-2">
                                <MapPin className="h-3.5 w-3.5 text-[#D5A52B]" aria-hidden="true" />
                                <span>{match.locationPlaceholder}</span>
                              </p>
                            </div>

                            <Button to={`/matches/${match.id}`} variant="outline" size="sm" fullWidth>
                              <span>View Match Details</span>
                              <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </Card>
                      </StaggerItem>
                    );
                  })}
                </StaggerGrid>
              )}
            </section>
          </RevealSection>
        )}

        {/* Confirmed Academy Competition Activities (PDF Section 9 & 10) */}
        <section aria-labelledby="match-activities-heading" className="space-y-6">
          <SectionHeader
            id="match-activities-heading"
            kicker="Competitive Play"
            title="Match & Event Activities"
          />

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {MATCH_ACTIVITIES.map((activity, index) => {
              const Icon = activity.icon;
              return (
                <motion.div
                  key={activity.code}
                  initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: prefersReduced ? 0 : 0.32,
                    delay: prefersReduced ? 0 : index * 0.06,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="h-full"
                >
                  <Card padding="lg" className="h-full space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold tracking-wider text-[#C8202B] dark:text-[#D5A83C] tabular-nums">
                        {activity.code}
                      </span>
                      <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#07152C] text-[#D5A83C] dark:border dark:border-white/10 dark:bg-[#162B4D]">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                    </div>

                    <h2 className="text-lg font-bold tracking-tight text-[#07152C] dark:text-white">
                      {activity.title}
                    </h2>

                    <p className="text-sm leading-relaxed text-[#475569] dark:text-[#C8D5E8]">
                      {activity.description}
                    </p>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </section>
      </PageContainer>
    </div>
  );
}
