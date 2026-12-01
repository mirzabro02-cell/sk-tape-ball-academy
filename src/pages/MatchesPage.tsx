import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  CalendarDays,
  ClipboardList,
  MapPin,
  Trophy,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { useScrollLock } from '@/src/hooks/useScrollLock';
import type { AdminMatch, MatchRecordStatus } from '@/src/types/admin';
import { cn } from '@/src/utils/cn';
import { isVerifiedPublishedMatch, sanitizeVerifiedMatchField } from '@/src/utils/matches';
import { sanitizeConfirmedText } from '@/src/utils/validation';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { MatchImageFrame } from '@/src/components/matches/MatchImageFrame';
import { Button } from '@/src/components/ui/Button';
import { buildMediaTransformStyle } from '@/src/components/ui/MediaImage';

type MatchStatusFilter = 'All' | MatchRecordStatus;

function getTeamMonogram(teamName: string): string {
  const words = teamName
    .trim()
    .split(/\s+/)
    .filter((w) => /[a-zA-Z0-9]/.test(w));

  if (words.length === 0) return 'SK';
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase();
}

function getStatusAccentClass(status: MatchRecordStatus): string {
  if (status === 'Completed') {
    return 'text-[#15803D] dark:text-[#6EE7B7]';
  }
  if (status === 'Postponed') {
    return 'text-[#B45309] dark:text-[#FBBF24]';
  }
  return 'text-[#8B6508] dark:text-[#D5A83C]';
}

export function MatchesPage() {
  useDocumentTitle('Matches & Results');
  const { state } = useAcademyState();
  const { siteSettings } = state;
  const prefersReduced = useReducedMotion();

  const [filter, setFilter] = useState<MatchStatusFilter>('All');
  const [heroBgError, setHeroBgError] = useState(false);
  const [scorecardMatch, setScorecardMatch] = useState<AdminMatch | null>(null);

  const matchesHeroBg = siteSettings.pageHeroBackgrounds?.matches;
  const matchesHeroBgSrc = matchesHeroBg?.src?.trim() || null;

  useEffect(() => {
    setHeroBgError(false);
  }, [matchesHeroBgSrc]);

  useScrollLock(Boolean(scorecardMatch));

  useEffect(() => {
    if (!scorecardMatch) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setScorecardMatch(null);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [scorecardMatch]);

  const hasHeroBg = Boolean(matchesHeroBgSrc) && !heroBgError;
  const academyName = sanitizeConfirmedText(siteSettings.academyName) || 'SK Tape Ball Academy';

  const verifiedMatches = useMemo(
    () => state.matches.filter(isVerifiedPublishedMatch),
    [state.matches],
  );

  const availableFilters = useMemo<MatchStatusFilter[]>(() => {
    const hasPostponed = verifiedMatches.some((m) => m.status === 'Postponed');
    return hasPostponed ? ['All', 'Upcoming', 'Completed', 'Postponed'] : ['All', 'Upcoming', 'Completed'];
  }, [verifiedMatches]);

  useEffect(() => {
    if (!availableFilters.includes(filter)) {
      setFilter('All');
    }
  }, [availableFilters, filter]);

  const filteredMatches = useMemo(
    () => verifiedMatches.filter((m) => filter === 'All' || m.status === filter),
    [verifiedMatches, filter],
  );

  return (
    <div>
      {/* Full-Bleed Edge-to-Edge Hero Directly Beneath Navigation (Aligned to Home Hero) */}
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
            <div className="absolute inset-0 bg-gradient-to-r from-[#050D1B]/96 via-[#07152C]/88 to-[#07152C]/55 sm:via-[#07152C]/72 sm:to-[#07152C]/15" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#050D1B]/80 via-transparent to-[#07152C]/35" />
          </div>
        ) : (
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#D5A83C]/14 blur-3xl" />
            <div className="absolute -left-24 -bottom-24 h-64 w-64 rounded-full bg-[#1E3F73]/30 blur-3xl" />
            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#D5A83C]/60 to-transparent" />
          </div>
        )}

        <PageContainer className="relative z-10 flex min-h-[300px] sm:min-h-[360px] lg:min-h-[400px] items-center py-10 sm:py-14">
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReduced ? 0 : 0.38, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-xl space-y-4 sm:space-y-5"
          >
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
              className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-extrabold uppercase leading-[0.95] tracking-tight text-white [text-wrap:balance] drop-shadow-[0_2px_14px_rgba(5,13,27,0.65)]"
            >
              Matches &amp; Results
            </h1>

            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-[2px] w-7 bg-[#D5A83C]" />
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D5A83C]">
                {academyName}
              </span>
            </div>

            <p className="max-w-lg text-sm sm:text-base lg:text-[17px] leading-relaxed text-[#E2E8F0] drop-shadow-[0_1px_8px_rgba(5,13,27,0.6)]">
              Leagues, tournaments, single-wicket competitions, and team matches organized at{' '}
              {academyName}.
            </p>
          </motion.div>
        </PageContainer>
      </section>

      {/* Main Matches & Results Directory / Clean Empty State */}
      <PageContainer className="mt-10 sm:mt-14">
        <section aria-labelledby="matches-directory-heading" className="space-y-7">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C8202B] dark:text-[#D5A83C]">
                Official Fixtures &amp; Outcomes
              </p>
              <h2
                id="matches-directory-heading"
                className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#07152C] dark:text-white"
              >
                Academy Matches &amp; Results
              </h2>
            </div>

            {verifiedMatches.length > 0 && (
              <div
                role="tablist"
                aria-label="Filter matches by status"
                className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[#CBD5E1] bg-white p-1 w-fit dark:border-white/15 dark:bg-[#0B1B36]"
              >
                {availableFilters.map((tab) => {
                  const active = filter === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setFilter(tab)}
                      className={cn(
                        'rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5A83C]',
                        active
                          ? 'bg-[#D5A83C] text-[#050D1B] shadow-xs'
                          : 'text-[#475569] hover:text-[#07152C] dark:text-[#B8C7DF] dark:hover:text-white',
                      )}
                    >
                      {tab === 'All' ? 'All Matches' : tab}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {verifiedMatches.length === 0 ? (
            <div className="rounded-[18px] border border-[#E2E8F0] bg-white px-6 py-10 sm:px-10 sm:py-12 shadow-[var(--shadow-card)] dark:border-white/12 dark:bg-gradient-to-b dark:from-[#102342] dark:to-[#09172E]">
              <div className="mx-auto flex max-w-lg flex-col items-center text-center space-y-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-[14px] border border-[#D5A83C]/45 bg-[#07152C] text-[#D5A83C]">
                  <Trophy className="h-5 w-5" aria-hidden="true" />
                </div>

                <div className="space-y-2">
                  <h3 className="text-xl font-bold tracking-tight text-[#07152C] dark:text-white">
                    No Published Matches Yet
                  </h3>
                  <p className="text-sm leading-relaxed text-[#475569] dark:text-[#C8D5E8]">
                    Confirmed fixtures, tournament schedules, and match results will appear here
                    once published by academy administration.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <Button to="/programs" variant="primary" size="md" shape="pill">
                    <span>Explore Programs</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button to="/register" variant="outline" size="md" shape="pill">
                    <span>Register Now</span>
                  </Button>
                </div>
              </div>
            </div>
          ) : filteredMatches.length === 0 ? (
            <div className="rounded-[18px] border border-[#E2E8F0] bg-white px-6 py-9 text-center space-y-3 shadow-[var(--shadow-card)] dark:border-white/12 dark:bg-[#0F213B]">
              <p className="text-base font-bold text-[#07152C] dark:text-white">
                No {filter} Matches Published
              </p>
              <p className="text-sm text-[#475569] dark:text-[#C8D5E8]">
                Select All Matches to view the academy’s published fixtures and results.
              </p>
              <div className="pt-1 flex justify-center">
                <Button variant="primary" size="sm" shape="pill" onClick={() => setFilter('All')}>
                  Show All Matches
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredMatches.map((match, index) => {
                const academyScore = sanitizeVerifiedMatchField(match.academyScore);
                const opponentScore = sanitizeVerifiedMatchField(match.opponentScore);
                const resultSummary = sanitizeVerifiedMatchField(match.resultSummary);
                const hasScorecardData = Boolean(academyScore || opponentScore || resultSummary);

                return (
                  <motion.article
                    key={match.id}
                    initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: prefersReduced ? 0 : 0.28,
                      delay: prefersReduced ? 0 : Math.min(index * 0.05, 0.25),
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="group flex h-full flex-col justify-between gap-5 rounded-[18px] border border-[#E2E8F0] bg-white p-6 shadow-[var(--shadow-card)] transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[#D5A83C]/75 hover:shadow-[var(--shadow-card-hover)] dark:border-[#D5A83C]/28 dark:bg-gradient-to-b dark:from-[#102342] dark:to-[#09172E] dark:hover:border-[#D5A83C]/75 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                  >
                    <div className="space-y-5">
                      <MatchImageFrame
                        src={match.imagePath}
                        alt={match.title}
                        transform={match.imageTransform}
                        emptyLabel="No match image"
                        className="aspect-[16/9] w-full rounded-[12px]"
                      />

                      {/* Card Header: Unboxed Metadata & Title */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.14em]">
                          <span className="truncate text-[#C8202B] dark:text-[#D5A83C]">
                            {match.matchType}
                          </span>
                          <span className={cn('shrink-0', getStatusAccentClass(match.status))}>
                            {match.status}
                          </span>
                        </div>
                        <h3 className="text-lg font-bold leading-snug tracking-tight text-[#07152C] dark:text-white">
                          {match.title}
                        </h3>
                      </div>

                      {/* Symmetrical Matchup Block (Reference-Inspired Team vs Team) */}
                      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3 border-y border-[#E2E8F0] py-4 dark:border-white/10">
                        <div className="flex flex-col items-center text-center min-w-0 space-y-2">
                          <div className="flex h-12 w-12 items-center justify-center rounded-[12px] border border-[#D5A83C]/50 bg-[#07152C] font-display text-base font-extrabold tracking-wide text-[#D5A83C]">
                            {getTeamMonogram(match.academyTeam)}
                          </div>
                          <p className="w-full text-xs sm:text-sm font-bold leading-snug text-[#07152C] dark:text-white line-clamp-2">
                            {match.academyTeam}
                          </p>
                          {academyScore && (
                            <p className="font-mono text-xs sm:text-sm font-bold text-[#8B6508] dark:text-[#D5A83C] tabular-nums">
                              {academyScore}
                            </p>
                          )}
                        </div>

                        <div className="flex h-12 items-center justify-center px-1">
                          <span className="font-display text-sm font-extrabold uppercase tracking-[0.2em] text-[#8B6508] dark:text-[#D5A83C]/85">
                            VS
                          </span>
                        </div>

                        <div className="flex flex-col items-center text-center min-w-0 space-y-2">
                          <div className="flex h-12 w-12 items-center justify-center rounded-[12px] border border-[#CBD5E1] bg-[#F4F6FA] font-display text-base font-extrabold tracking-wide text-[#07152C] dark:border-white/18 dark:bg-[#162B4D] dark:text-white">
                            {getTeamMonogram(match.opponentTeam)}
                          </div>
                          <p className="w-full text-xs sm:text-sm font-bold leading-snug text-[#07152C] dark:text-white line-clamp-2">
                            {match.opponentTeam}
                          </p>
                          {opponentScore && (
                            <p className="font-mono text-xs sm:text-sm font-bold text-[#334155] dark:text-[#E2E8F0] tabular-nums">
                              {opponentScore}
                            </p>
                          )}
                        </div>
                      </div>

                      {resultSummary && (
                        <p className="text-xs sm:text-sm leading-relaxed text-[#475569] dark:text-[#C8D5E8]">
                          {resultSummary}
                        </p>
                      )}
                    </div>

                    {/* Date / Venue & Card Footer Actions */}
                    <div className="space-y-4 pt-1">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#64748B] dark:text-[#9EB2CE]">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays
                            className="h-3.5 w-3.5 shrink-0 text-[#8B6508] dark:text-[#D5A83C]"
                            aria-hidden="true"
                          />
                          <span>{match.datePlaceholder}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin
                            className="h-3.5 w-3.5 shrink-0 text-[#8B6508] dark:text-[#D5A83C]"
                            aria-hidden="true"
                          />
                          <span>{match.locationPlaceholder}</span>
                        </span>
                      </div>

                      <div
                        className={cn(
                          'grid gap-2.5',
                          hasScorecardData ? 'grid-cols-2' : 'grid-cols-1',
                        )}
                      >
                        <Button
                          to={`/matches/${match.id}`}
                          variant="outline"
                          size="sm"
                          shape="pill"
                          fullWidth
                          className="border-[#D5A83C]/70 text-[#07152C] hover:border-[#D5A83C] hover:bg-[#D5A83C] hover:text-[#050D1B] dark:border-[#D5A83C]/65 dark:text-white dark:hover:bg-[#D5A83C] dark:hover:text-[#050D1B]"
                        >
                          <span>Match Details</span>
                          {!hasScorecardData && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
                        </Button>

                        {hasScorecardData && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            shape="pill"
                            fullWidth
                            onClick={() => setScorecardMatch(match)}
                          >
                            <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Scorecard</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </section>
      </PageContainer>

      {/* Verified Scorecard Summary Modal (Only opened from matches with verified Admin scorecard data) */}
      {scorecardMatch &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="scorecard-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#050D1B]/80 p-4 backdrop-blur-xs"
            onClick={() => setScorecardMatch(null)}
          >
            <div
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-lg overflow-hidden rounded-[18px] border border-[#E2E8F0] bg-white shadow-2xl dark:border-white/15 dark:bg-[#0F213B]"
            >
              <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] px-6 py-4 dark:border-white/10">
                <div className="min-w-0 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C8202B] dark:text-[#D5A83C]">
                    {scorecardMatch.matchType} · {scorecardMatch.status}
                  </p>
                  <h3
                    id="scorecard-modal-title"
                    className="text-lg font-bold text-[#07152C] dark:text-white truncate"
                  >
                    {scorecardMatch.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setScorecardMatch(null)}
                  aria-label="Close scorecard"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[#CBD5E1] text-[#07152C] hover:bg-[#F5F7FA] dark:border-white/20 dark:text-white dark:hover:bg-[#162B4D] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="p-6 space-y-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-[12px] border border-[#E2E8F0] bg-[#F4F6FA] p-4 space-y-1 dark:border-white/10 dark:bg-[#07152C]">
                    <p className="text-xs font-semibold text-[#64748B] dark:text-[#9EB2CE]">
                      {scorecardMatch.academyTeam}
                    </p>
                    <p className="font-mono text-lg font-bold text-[#8B6508] dark:text-[#D5A83C] tabular-nums">
                      {sanitizeVerifiedMatchField(scorecardMatch.academyScore) || 'Score not listed'}
                    </p>
                  </div>

                  <div className="rounded-[12px] border border-[#E2E8F0] bg-[#F4F6FA] p-4 space-y-1 dark:border-white/10 dark:bg-[#07152C]">
                    <p className="text-xs font-semibold text-[#64748B] dark:text-[#9EB2CE]">
                      {scorecardMatch.opponentTeam}
                    </p>
                    <p className="font-mono text-lg font-bold text-[#07152C] dark:text-white tabular-nums">
                      {sanitizeVerifiedMatchField(scorecardMatch.opponentScore) || 'Score not listed'}
                    </p>
                  </div>
                </div>

                {sanitizeVerifiedMatchField(scorecardMatch.resultSummary) && (
                  <p className="text-sm leading-relaxed text-[#334155] dark:text-[#C8D5E8]">
                    <strong className="text-[#07152C] dark:text-white">Result:</strong>{' '}
                    {sanitizeVerifiedMatchField(scorecardMatch.resultSummary)}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4 text-xs text-[#64748B] dark:border-white/10 dark:text-[#9EB2CE]">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span>{scorecardMatch.datePlaceholder}</span>
                    <span aria-hidden="true">·</span>
                    <span>{scorecardMatch.locationPlaceholder}</span>
                  </div>

                  <Button
                    to={`/matches/${scorecardMatch.id}`}
                    variant="primary"
                    size="sm"
                    shape="pill"
                    onClick={() => setScorecardMatch(null)}
                  >
                    <span>Full Match Page</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
