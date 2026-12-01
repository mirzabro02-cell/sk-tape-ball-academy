import { ArrowLeft, CalendarDays, MapPin, Trophy, Users } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { isVerifiedPublishedMatch, sanitizeVerifiedMatchField } from '@/src/utils/matches';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { RevealSection } from '@/src/components/motion/MotionPrimitives';
import { MatchImageFrame } from '@/src/components/matches/MatchImageFrame';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { CtaBanner } from '@/src/components/ui/CtaBanner';
import { PageHero } from '@/src/components/ui/PageHero';

export function MatchDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { state } = useAcademyState();

  const match = state.matches.filter(isVerifiedPublishedMatch).find((item) => item.id === slug);

  useDocumentTitle(match ? match.title : 'Match Details Unavailable');

  if (!match) {
    return (
      <div>
        <PageHero
          pageKey="matches"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Matches & Results', to: '/matches' },
            { label: 'Match Unavailable' },
          ]}
          kicker="Matches & Results"
          title="Match Not Found"
          description="The requested fixture or match record is unavailable or not currently published."
          actions={
            <Button to="/matches" variant="primary" size="lg" shape="pill">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Matches &amp; Results</span>
            </Button>
          }
        />

        <PageContainer className="mt-10 sm:mt-14">
          <Card className="mx-auto max-w-xl text-center space-y-4" padding="lg">
            <p className="text-xs font-bold uppercase tracking-wider text-[#C8202B] dark:text-[#D5A52B]">
              Match Not Found
            </p>
            <h2 className="text-2xl font-bold text-[#07152C] dark:text-white">
              Requested Match or Event Unavailable
            </h2>
            <p className="text-sm text-[#475569] dark:text-[#B4C4DC]">
              The requested fixture or match record could not be found. Return to the Matches &amp;
              Results page to view published academy activities.
            </p>
            <div className="pt-2 flex justify-center">
              <Button to="/matches" variant="primary">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Matches &amp; Results</span>
              </Button>
            </div>
          </Card>
        </PageContainer>
      </div>
    );
  }

  const academyScore = sanitizeVerifiedMatchField(match.academyScore);
  const opponentScore = sanitizeVerifiedMatchField(match.opponentScore);
  const resultSummary = sanitizeVerifiedMatchField(match.resultSummary);

  return (
    <div>
      <PageHero
        pageKey="matches"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Matches & Results', to: '/matches' },
          { label: match.title },
        ]}
        kicker={`${match.matchType} · ${match.status}`}
        title={match.title}
        description={
          resultSummary ||
          `${match.academyTeam} vs ${match.opponentTeam} organized by SK Tape Ball Academy.`
        }
        actions={
          <>
            <Button to="/register" variant="primary" size="lg" shape="pill">
              Register Now
            </Button>
            <Button to="/matches" variant="outlineLight" size="lg" shape="pill">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Matches &amp; Results</span>
            </Button>
          </>
        }
      />

      <PageContainer className="mt-10 sm:mt-14 space-y-12 sm:space-y-16">
      <RevealSection>
        <div className="space-y-6">
          <MatchImageFrame
            src={match.imagePath}
            alt={match.title}
            transform={match.imageTransform}
            emptyLabel="No match image published"
            className="aspect-[16/9] max-h-[360px] w-full rounded-[16px]"
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5 space-y-4" padding="lg">
            <h2 className="text-lg font-bold text-[#07152C] dark:text-white">Match Information</h2>
            <div className="space-y-3 border-t border-[#E2E8F0] pt-4 text-sm text-[#475569] dark:border-white/10 dark:text-[#B4C4DC]">
              <p className="flex items-start gap-2.5">
                <CalendarDays
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#07152C] dark:text-[#D5A52B]"
                  aria-hidden="true"
                />
                <span>
                  <strong className="text-[#07152C] dark:text-white">Schedule:</strong>{' '}
                  {match.datePlaceholder}
                </span>
              </p>
              <p className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#8B6508] dark:text-[#D5A52B]" aria-hidden="true" />
                <span>
                  <strong className="text-[#07152C] dark:text-white">Ground / Venue:</strong>{' '}
                  {match.locationPlaceholder}
                </span>
              </p>
              <p className="flex items-start gap-2.5">
                <Trophy
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#C8202B] dark:text-[#D5A52B]"
                  aria-hidden="true"
                />
                <span>
                  <strong className="text-[#07152C] dark:text-white">Status:</strong> {match.status}
                </span>
              </p>
            </div>
          </Card>

          <Card className="lg:col-span-7 space-y-4" padding="lg">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[#07152C] dark:text-[#D5A52B]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#07152C] dark:text-white">
                Competing Sides &amp; Scores
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-4 border-t border-[#E2E8F0] pt-4 sm:grid-cols-2 dark:border-white/10">
              <div className="rounded-[12px] border border-[#E2E8F0] bg-[#F5F7FA] p-4 space-y-1 dark:border-white/10 dark:bg-[#07152C]">
                <p className="text-xs font-bold uppercase tracking-wider text-[#C8202B] dark:text-[#D5A52B]">
                  Academy Side
                </p>
                <p className="text-base font-bold text-[#07152C] dark:text-white">
                  {match.academyTeam}
                </p>
                {academyScore && (
                  <p className="text-sm font-semibold text-[#475569] dark:text-[#B4C4DC]">
                    {academyScore}
                  </p>
                )}
              </div>

              <div className="rounded-[12px] border border-[#E2E8F0] bg-[#F5F7FA] p-4 space-y-1 dark:border-white/10 dark:bg-[#07152C]">
                <p className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-[#7F95B8]">
                  Opponent / Group
                </p>
                <p className="text-base font-bold text-[#07152C] dark:text-white">
                  {match.opponentTeam}
                </p>
                {opponentScore && (
                  <p className="text-sm font-semibold text-[#475569] dark:text-[#B4C4DC]">
                    {opponentScore}
                  </p>
                )}
              </div>
            </div>

            {resultSummary && (
              <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-4 text-sm text-[#07152C] dark:border-white/10 dark:bg-[#162B4D] dark:text-white">
                <strong>Summary:</strong> {resultSummary}
              </div>
            )}
          </Card>
          </div>
        </div>
      </RevealSection>

      <CtaBanner
        title="Join Upcoming Academy Training & Match Activities"
        description="Submit an online registration or reach out to SK Tape Ball Academy in Sabzazar, Lahore."
        primaryLabel="Register Now"
        primaryTo="/register"
        secondaryLabel="Contact Desk"
        secondaryTo="/contact"
      />
      </PageContainer>
    </div>
  );
}
