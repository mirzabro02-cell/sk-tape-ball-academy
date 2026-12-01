import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  ClipboardCheck,
  Crosshair,
  Repeat,
  Target,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import lanesImg from '@/src/assets/images/academy_training_lanes_1795439225599.jpg';
import battingImg from '@/src/assets/images/drill_power_batting_1795439224792.jpg';
import paceImg from '@/src/assets/images/drill_pace_bowling_1795439224452.jpg';
import fieldingImg from '@/src/assets/images/drill_fielding_agility_1795439226739.jpg';
import { CONFIRMED_PROGRAM_IDS, useAcademyState } from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { sanitizeConfirmedText, sanitizeEditableCmsText } from '@/src/utils/validation';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { buildMediaTransformStyle, MediaImage } from '@/src/components/ui/MediaImage';
import { SectionHeader } from '@/src/components/ui/SectionHeader';

interface ConfirmedProgramDefinition {
  id: string;
  code: string;
  title: string;
  legacyDefaultTitle: string;
  description: string;
  legacyDefaultDescriptionPrefix: string;
  pdfScopeDetail: string;
  imagePath: string;
  imageAlt: string;
  icon: typeof Activity;
}

const CONFIRMED_PROGRAMS: ConfirmedProgramDefinition[] = [
  {
    id: 'prog-fitness',
    code: '01',
    title: 'Fitness',
    legacyDefaultTitle: 'Athletic Fitness & Conditioning',
    description:
      'Athletic conditioning for stamina, power, speed, mobility, flexibility, and elasticity.',
    legacyDefaultDescriptionPrefix: 'Around 200 structured exercises',
    pdfScopeDetail:
      'Targets stamina, power, speed, mobility, flexibility, and elasticity using a wide range of approximately 200 exercises to improve players’ movement and athletic conditioning.',
    imagePath: lanesImg,
    imageAlt: 'Cricket conditioning and fitness drill lanes',
    icon: Activity,
  },
  {
    id: 'prog-batting',
    code: '02',
    title: 'Tape Ball Batting',
    legacyDefaultTitle: 'Tape Ball Batting',
    description:
      'Player assessment and focused practice to develop shot technique, timing, control, and consistency.',
    legacyDefaultDescriptionPrefix: 'Individual strengths and weaknesses assessment',
    pdfScopeDetail:
      'Begins with an assessment of each player’s strengths and weaknesses, followed by approximately 20–25 practice methods per shot with repetition to build technique, timing, control, and consistency.',
    imagePath: battingImg,
    imageAlt: 'Tape ball batting stance and shot practice visual',
    icon: Target,
  },
  {
    id: 'prog-bowling',
    code: '03',
    title: 'Tape Ball Bowling',
    legacyDefaultTitle: 'Tape Ball Bowling',
    description: 'Drills focused on bowling speed, accuracy, line, and length.',
    legacyDefaultDescriptionPrefix: 'Targeted drills to build raw pace',
    pdfScopeDetail:
      'Focuses on improving bowling speed, accuracy, line, and length through specific drills and repeated practice.',
    imagePath: paceImg,
    imageAlt: 'Tape ball bowling delivery and target accuracy visual',
    icon: Zap,
  },
  {
    id: 'prog-fielding',
    code: '04',
    title: 'Fielding',
    legacyDefaultTitle: 'Fielding & Catching',
    description: 'Catching and ground-fielding drills for movement, reaction, and control.',
    legacyDefaultDescriptionPrefix: 'Complete fielding routines covering',
    pdfScopeDetail:
      'Includes short catches, fast catches, long/high catches, and ground-fielding drills to improve catching, movement, reaction, and control.',
    imagePath: fieldingImg,
    imageAlt: 'Cricket fielding and catching agility visual',
    icon: Crosshair,
  },
];

const COACHING_METHOD_STEPS = [
  {
    code: '01',
    icon: ClipboardCheck,
    title: 'Assess the Player',
    summary: 'Identify each player’s individual strengths and weaknesses before structuring work.',
  },
  {
    code: '02',
    icon: Repeat,
    title: 'Drills & Practice Methods',
    summary: 'Work on specific technical and conditioning areas through focused repetition.',
  },
  {
    code: '03',
    icon: TrendingUp,
    title: 'Progressive Development',
    summary: 'Build technique, timing, accuracy, control, and athletic consistency over time.',
  },
] as const;

export function ProgramsPage() {
  useDocumentTitle('Training Programs');
  const { state } = useAcademyState();
  const { siteSettings } = state;
  const prefersReduced = useReducedMotion();
  const [heroBgError, setHeroBgError] = useState(false);

  const programsHeroBg = siteSettings.pageHeroBackgrounds?.programs;
  const programsHeroBgSrc = programsHeroBg?.src?.trim() || null;
  useEffect(() => {
    setHeroBgError(false);
  }, [programsHeroBgSrc]);
  const hasHeroBg = Boolean(programsHeroBgSrc) && !heroBgError;

  const academyName = sanitizeConfirmedText(siteSettings.academyName) || 'SK Tape Ball Academy';
  const locationText =
    sanitizeConfirmedText(siteSettings.locationText) || 'Sabzazar, Lahore, Pakistan';

  const programsDetails = siteSettings.programsDetails;
  const approachSummary = sanitizeEditableCmsText(
    programsDetails?.approachSummary,
    'A structured, skill-based and repetition-focused approach: assess the player, identify strengths and weaknesses, work on specific areas through drills and practice methods, and develop performance progressively.',
  );

  const programStatusRows = [
    {
      label: 'Individual Training & Progression Plans',
      value: sanitizeEditableCmsText(programsDetails?.progressionPlans),
    },
    {
      label: 'Additional Formats (Wicketkeeping, All-Rounder, Levels, 1-on-1 & Group)',
      value: sanitizeEditableCmsText(programsDetails?.additionalFormats),
    },
    {
      label: 'Hard-Ball Cricket Training',
      value: sanitizeEditableCmsText(programsDetails?.hardBallTraining),
    },
  ];

  const coreVisiblePrograms = CONFIRMED_PROGRAMS.filter((item) => {
    const cmsRecord = state.programs.find((p) => p.id === item.id);
    return cmsRecord ? cmsRecord.published !== false : true;
  }).map((item) => {
    const cmsRecord = state.programs.find((p) => p.id === item.id);
    const cmsTitle = sanitizeConfirmedText(cmsRecord?.title);
    const cmsDesc = sanitizeConfirmedText(cmsRecord?.description);

    const resolvedTitle =
      cmsTitle && cmsTitle !== item.legacyDefaultTitle ? cmsTitle : item.title;

    const usesLegacyDefaultDescription =
      cmsDesc.startsWith(item.legacyDefaultDescriptionPrefix);

    const resolvedDescription =
      cmsDesc && !usesLegacyDefaultDescription ? cmsDesc : item.description;

    const resolvedImage = cmsRecord?.imagePath?.trim() || item.imagePath;

    return {
      ...item,
      title: resolvedTitle,
      description: resolvedDescription,
      imageSrc: resolvedImage,
      imageTransform: cmsRecord?.imageTransform,
    };
  });

  const adminPublishedExtraPrograms = state.programs
    .filter((p) => !CONFIRMED_PROGRAM_IDS.has(p.id) && p.published === true)
    .map((p, idx) => ({
      id: p.id,
      code: p.code || String(coreVisiblePrograms.length + idx + 1).padStart(2, '0'),
      title: sanitizeConfirmedText(p.title),
      description: sanitizeConfirmedText(p.description),
      imageSrc: p.imagePath?.trim() || lanesImg,
      imageAlt: sanitizeConfirmedText(p.title) || 'Academy training program',
      imageTransform: p.imageTransform,
      icon: Trophy,
    }))
    .filter((p) => Boolean(p.title));

  const visiblePrograms = [...coreVisiblePrograms, ...adminPublishedExtraPrograms];

  return (
    <div>
      {/* Full-Bleed Edge-to-Edge Hero Directly Beneath Navigation */}
      <section
        aria-labelledby="programs-hero-heading"
        className="relative w-full overflow-hidden border-b border-white/10 bg-gradient-to-br from-[#07152C] via-[#101D35] to-[#050D1B] text-white"
      >
        {hasHeroBg && programsHeroBgSrc ? (
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <img
              src={programsHeroBgSrc}
              alt=""
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setHeroBgError(true)}
              style={buildMediaTransformStyle(programsHeroBg?.transform)}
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
              <span className="text-[#D5A83C] font-semibold">Training Programs</span>
            </nav>

            <h1
              id="programs-hero-heading"
              className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-extrabold uppercase leading-[0.98] tracking-tight text-white [text-wrap:balance] drop-shadow-[0_2px_14px_rgba(5,13,27,0.65)]"
            >
              Training Programs
            </h1>

            <p className="max-w-xl text-sm sm:text-base lg:text-[17px] leading-relaxed text-[#E2E8F0] drop-shadow-[0_1px_8px_rgba(5,13,27,0.6)]">
              Four core tape-ball cricket development areas at {academyName}.
            </p>
          </div>
        </PageContainer>
      </section>

      <PageContainer className="mt-10 sm:mt-14 space-y-12 sm:space-y-14">
        {/* Confirmed Program Cards: 4 cols desktop, 2 cols tablet, 1 col mobile */}
        {visiblePrograms.length > 0 && (
          <section aria-label="Core Training Areas">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
              {visiblePrograms.map((program, index) => {
                const Icon = program.icon;

                return (
                  <motion.div
                    key={program.id}
                    initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: prefersReduced ? 0 : 0.32,
                      delay: prefersReduced ? 0 : index * 0.06,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="h-full"
                  >
                    <article
                      tabIndex={0}
                      aria-label={program.title}
                      className="group h-full touch-manipulation rounded-[16px] outline-none focus-visible:ring-2 focus-visible:ring-[#D5A83C] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)]"
                    >
                      <Card
                        padding="none"
                        className="h-full overflow-hidden flex flex-col transition-[transform,border-color,box-shadow] duration-200 ease-out group-hover:-translate-y-1 group-hover:border-[#D5A83C]/80 group-hover:shadow-[0_16px_36px_-16px_rgba(213,168,60,0.38)] group-focus-visible:-translate-y-1 group-focus-visible:border-[#D5A83C]/85 group-focus-visible:shadow-[0_16px_36px_-16px_rgba(213,168,60,0.42)] group-active:scale-[0.99] group-active:border-[#D5A83C]/80 group-active:shadow-[0_12px_28px_-14px_rgba(213,168,60,0.34)] dark:group-hover:border-[#D5A83C]/75 dark:group-focus-visible:border-[#D5A83C]/85 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 motion-reduce:group-focus-visible:translate-y-0 motion-reduce:group-active:scale-100"
                      >
                        <div className="aspect-[16/10] w-full overflow-hidden border-b border-[#E2E8F0] bg-[#07152C] dark:border-white/10">
                          <div className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.04] group-focus-visible:scale-[1.04] group-active:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-focus-visible:scale-100 motion-reduce:group-active:scale-100">
                            <MediaImage
                              src={program.imageSrc}
                              alt={program.imageAlt}
                              transform={program.imageTransform}
                              fallbackLabel={program.title}
                              priority
                              className="h-full w-full"
                            />
                          </div>
                        </div>

                        <div className="flex flex-1 flex-col gap-3 p-6">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold tracking-wider text-[#C8202B] dark:text-[#D5A83C] tabular-nums">
                              {program.code}
                            </span>
                            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#07152C] text-[#D5A83C] transition-colors duration-200 group-hover:bg-[#102342] group-focus-visible:bg-[#102342] dark:border dark:border-white/10 dark:bg-[#162B4D] dark:group-hover:border-[#D5A83C]/45">
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </div>
                          </div>

                          <h2 className="text-xl font-bold tracking-tight text-[#07152C] dark:text-white">
                            {program.title}
                          </h2>

                          {program.description && (
                            <p className="text-sm leading-relaxed text-[#475569] dark:text-[#C8D5E8]">
                              {program.description}
                            </p>
                          )}
                        </div>
                      </Card>
                    </article>
                  </motion.div>
                );
              })}
            </div>
          </section>
        )}

        {/* Concise Training Approach & Core Program Details (PDF Section 3) */}
        <section aria-labelledby="training-approach-heading" className="space-y-8">
          <SectionHeader
            id="training-approach-heading"
            kicker="Training Approach & Scope"
            title="Structured Skill Development"
            description={approachSummary}
          />

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {COACHING_METHOD_STEPS.map((step) => {
              const StepIcon = step.icon;
              return (
                <Card key={step.code} tone="muted" padding="md" className="h-full space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold tracking-wider text-[#C8202B] dark:text-[#D5A83C] tabular-nums">
                      {step.code}
                    </span>
                    <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#07152C] text-[#D5A83C] dark:border dark:border-white/10 dark:bg-[#162B4D]">
                      <StepIcon className="h-4 w-4" aria-hidden="true" />
                    </div>
                  </div>
                  <h3 className="text-base font-bold tracking-tight text-[#07152C] dark:text-white">
                    {step.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#475569] dark:text-[#C8D5E8]">
                    {step.summary}
                  </p>
                </Card>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {CONFIRMED_PROGRAMS.map((item) => {
              const AreaIcon = item.icon;
              return (
                <Card key={item.id} padding="md" className="h-full space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#07152C] text-[#D5A83C] dark:border dark:border-white/10 dark:bg-[#162B4D]">
                      <AreaIcon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-bold tracking-tight text-[#07152C] dark:text-white">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-sm leading-relaxed text-[#475569] dark:text-[#C8D5E8]">
                    {item.pdfScopeDetail}
                  </p>
                </Card>
              );
            })}
          </div>

          <Card padding="lg" className="space-y-4">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C8202B] dark:text-[#D5A83C]">
                Program Scope &amp; Confirmation Status
              </p>
              <h3 className="text-lg font-bold tracking-tight text-[#07152C] dark:text-white">
                Additional Training Details
              </h3>
            </div>

            <dl className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0] dark:divide-white/10 dark:border-white/10">
              {programStatusRows.map((row) => (
                <div
                  key={row.label}
                  className="py-3.5 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
                >
                  <dt className="text-sm font-semibold text-[#07152C] dark:text-white">
                    {row.label}
                  </dt>
                  <dd className="text-sm font-medium text-[#475569] dark:text-[#C8D5E8] sm:text-right shrink-0">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        </section>

        {/* Compact Admissions CTA */}
        <Card tone="navy" padding="lg">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-xl space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#D5A83C]">
                Admissions &amp; Onboarding
              </p>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white [text-wrap:balance]">
                Explore Admissions at {academyName}
              </h2>
              <p className="text-sm leading-relaxed text-[#C8D5E8]">
                Review current admission status, registration fields, and onboarding steps for training in {locationText}.
              </p>
            </div>
            <div className="shrink-0">
              <Button to="/admissions" variant="primary" size="lg" shape="pill">
                <span>View Admissions</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </Card>
      </PageContainer>
    </div>
  );
}

