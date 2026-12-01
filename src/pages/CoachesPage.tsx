import { useEffect, useState } from 'react';
import { ClipboardCheck, Repeat, TrendingUp } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import type { AdminCoach } from '@/src/types/admin';
import { sanitizeConfirmedText } from '@/src/utils/validation';
import { CoachCard } from '@/src/components/academy/CoachCard';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { Card } from '@/src/components/ui/Card';
import { buildMediaTransformStyle } from '@/src/components/ui/MediaImage';
import { SectionHeader } from '@/src/components/ui/SectionHeader';

interface VerifiedCoachViewModel extends AdminCoach {
  fullName: string;
  roleTitle: string;
  bio: string;
  experienceLabel: string;
  specialties: string[];
  imageSrc: string | null;
}

const COACHING_APPROACH_STEPS = [
  {
    code: '01',
    icon: ClipboardCheck,
    text: 'Assess the player’s strengths and weaknesses.',
  },
  {
    code: '02',
    icon: Repeat,
    text: 'Work on specific areas through drills and repetition.',
  },
  {
    code: '03',
    icon: TrendingUp,
    text: 'Develop performance progressively.',
  },
] as const;

function VerifiedCoachCard({
  coach,
  index,
  prefersReduced,
}: {
  coach: VerifiedCoachViewModel;
  index: number;
  prefersReduced: boolean;
}) {
  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: prefersReduced ? 0 : 0.32,
        delay: prefersReduced ? 0 : index * 0.06,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      <CoachCard coach={coach} showSpecialties />
    </motion.div>
  );
}

export function CoachesPage() {
  useDocumentTitle('Coaches');
  const { state } = useAcademyState();
  const { siteSettings } = state;
  const prefersReduced = useReducedMotion();
  const [heroBgError, setHeroBgError] = useState(false);

  const coachesHeroBg = siteSettings.pageHeroBackgrounds?.coaches;
  const coachesHeroBgSrc = coachesHeroBg?.src?.trim() || null;
  useEffect(() => {
    setHeroBgError(false);
  }, [coachesHeroBgSrc]);
  const hasHeroBg = Boolean(coachesHeroBgSrc) && !heroBgError;

  const academyName = sanitizeConfirmedText(siteSettings.academyName) || 'SK Tape Ball Academy';

  const publishedCoaches: VerifiedCoachViewModel[] = state.coaches
    .filter((coach) => coach.published !== false)
    .map((coach) => ({
      ...coach,
      fullName: sanitizeConfirmedText(coach.fullName),
      roleTitle: sanitizeConfirmedText(coach.roleTitle),
      bio: sanitizeConfirmedText(coach.bio),
      experienceLabel: sanitizeConfirmedText(coach.experienceLabel),
      specialties: (coach.specialties ?? [])
        .map((item) => sanitizeConfirmedText(item))
        .filter(Boolean),
      imageSrc: coach.imageSrc?.trim() || null,
    }))
    .filter((coach) => Boolean(coach.fullName) && Boolean(coach.roleTitle));

  const gridColumnsClass =
    publishedCoaches.length === 1
      ? 'grid grid-cols-1 items-start max-w-md'
      : publishedCoaches.length === 2
        ? 'grid grid-cols-1 items-start gap-6 md:grid-cols-2 max-w-4xl'
        : publishedCoaches.length === 3
          ? 'grid grid-cols-1 items-start gap-6 md:grid-cols-2 lg:grid-cols-3'
          : 'grid grid-cols-1 items-start gap-6 md:grid-cols-2 xl:grid-cols-4';

  return (
    <div>
      {/* Full-Bleed Edge-to-Edge Hero Directly Beneath Navigation */}
      <section
        aria-labelledby="coaches-hero-heading"
        className="relative w-full overflow-hidden border-b border-white/10 bg-gradient-to-br from-[#07152C] via-[#101D35] to-[#050D1B] text-white"
      >
        {hasHeroBg && coachesHeroBgSrc ? (
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <img
              src={coachesHeroBgSrc}
              alt=""
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setHeroBgError(true)}
              style={buildMediaTransformStyle(coachesHeroBg?.transform)}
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
              <span className="text-[#D5A83C] font-semibold">Coaches</span>
            </nav>

            <h1
              id="coaches-hero-heading"
              className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-extrabold uppercase leading-[0.98] tracking-tight text-white [text-wrap:balance] drop-shadow-[0_2px_14px_rgba(5,13,27,0.65)]"
            >
              Coaches
            </h1>

            <p className="max-w-xl text-sm sm:text-base lg:text-[17px] leading-relaxed text-[#E2E8F0] drop-shadow-[0_1px_8px_rgba(5,13,27,0.6)]">
              Structured, skill-based tape-ball cricket coaching at {academyName}.
            </p>
          </div>
        </PageContainer>
      </section>

      <PageContainer className="mt-10 sm:mt-14 space-y-12 sm:space-y-14">
        {/* Verified Published Coach Profiles — hidden completely when none are published */}
        {publishedCoaches.length > 0 && (
          <section aria-label="Published Coaching Profiles">
            <div className={gridColumnsClass}>
              {publishedCoaches.map((coach, index) => (
                <VerifiedCoachCard
                  key={coach.id}
                  coach={coach}
                  index={index}
                  prefersReduced={prefersReduced}
                />
              ))}
            </div>
          </section>
        )}

        {/* Compact Coaching Approach Section (PDF-confirmed points only) */}
        <section aria-labelledby="coaching-approach-heading" className="space-y-6">
          <SectionHeader
            id="coaching-approach-heading"
            kicker="Training Method"
            title="Coaching Approach"
          />

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {COACHING_APPROACH_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <Card key={step.code} padding="md" className="h-full space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold tracking-wider text-[#C8202B] dark:text-[#D5A83C] tabular-nums">
                      {step.code}
                    </span>
                    <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#07152C] text-[#D5A83C] dark:border dark:border-white/10 dark:bg-[#162B4D]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                  </div>
                  <p className="text-base font-semibold leading-snug text-[#07152C] dark:text-white">
                    {step.text}
                  </p>
                </Card>
              );
            })}
          </div>
        </section>
      </PageContainer>
    </div>
  );
}
