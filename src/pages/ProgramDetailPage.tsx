import { ArrowLeft, CheckCircle2, ClipboardCheck, Layers } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { CONFIRMED_PROGRAM_IDS, useAcademyState } from '@/src/context/AcademyStateContext';
import { TRAINING_PROGRAMS_DATA, type TrainingProgramDetail } from '@/src/data/academyInfo';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { sanitizeConfirmedText, sanitizeEditableCmsText } from '@/src/utils/validation';
import { ProgramCard } from '@/src/components/academy/ProgramCard';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { CtaBanner } from '@/src/components/ui/CtaBanner';
import { MediaImage } from '@/src/components/ui/MediaImage';
import { PageHero } from '@/src/components/ui/PageHero';
import { SectionHeader } from '@/src/components/ui/SectionHeader';

const SLUG_TO_PROGRAM_ID: Record<string, string> = {
  'fitness-agility': 'prog-fitness',
  batting: 'prog-batting',
  'fast-bowling': 'prog-bowling',
  fielding: 'prog-fielding',
  'wicket-keeping': 'prog-keeping',
  'spin-bowling': 'prog-spin',
  beginner: 'prog-beginner',
  advanced: 'prog-advanced',
  'personal-coaching': 'prog-personal',
};

const ID_TO_CANONICAL_SLUG: Record<string, string> = {
  'prog-fitness': 'fitness-agility',
  'prog-batting': 'batting',
  'prog-bowling': 'fast-bowling',
  'prog-fielding': 'fielding',
};

const DEFAULT_PDF_APPROACH = [
  'Assess the player and identify strengths and weaknesses',
  'Practise specific areas through structured drills and practice methods',
  'Develop performance progressively',
];

export function ProgramDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { state } = useAcademyState();
  const { siteSettings } = state;

  const canonicalSlug = ID_TO_CANONICAL_SLUG[slug] ?? slug;
  const mappedId = SLUG_TO_PROGRAM_ID[canonicalSlug] ?? canonicalSlug;

  function isProgramSlugPublished(candidateSlug: string): boolean {
    const id = SLUG_TO_PROGRAM_ID[candidateSlug];
    if (!id) return false;
    const cmsRecord = state.programs.find((p) => p.id === id);
    if (cmsRecord) {
      return cmsRecord.published === true;
    }
    return CONFIRMED_PROGRAM_IDS.has(id);
  }

  const staticProgram = TRAINING_PROGRAMS_DATA.find((item) => item.slug === canonicalSlug);
  const cmsRecord = state.programs.find(
    (p) => p.id === mappedId || (p.slug && p.slug === canonicalSlug),
  );

  const isPublished = cmsRecord
    ? cmsRecord.published === true
    : staticProgram
      ? CONFIRMED_PROGRAM_IDS.has(staticProgram.programId)
      : false;

  const program: TrainingProgramDetail | undefined = isPublished
    ? {
        slug: canonicalSlug,
        programId: cmsRecord?.id ?? staticProgram?.programId ?? mappedId,
        code: cmsRecord?.code || staticProgram?.code || '01',
        title:
          sanitizeConfirmedText(cmsRecord?.title) ||
          staticProgram?.title ||
          'Training Program',
        category: cmsRecord?.category ?? staticProgram?.category ?? 'Skill Track',
        focusLabel: sanitizeEditableCmsText(
          cmsRecord?.focusLabel,
          staticProgram?.focusLabel ?? 'To be confirmed',
        ),
        shortDescription: sanitizeEditableCmsText(
          cmsRecord?.description,
          staticProgram?.shortDescription ?? 'To be confirmed',
        ),
        introduction: sanitizeEditableCmsText(
          cmsRecord?.introduction,
          sanitizeConfirmedText(cmsRecord?.description) ||
            staticProgram?.introduction ||
            'To be confirmed',
        ),
        skillsCovered:
          cmsRecord?.skillsCovered && cmsRecord.skillsCovered.length > 0
            ? cmsRecord.skillsCovered.map((s) => sanitizeConfirmedText(s)).filter(Boolean)
            : (staticProgram?.skillsCovered ?? []),
        trainingApproach:
          cmsRecord?.trainingApproach && cmsRecord.trainingApproach.length > 0
            ? cmsRecord.trainingApproach.map((s) => sanitizeConfirmedText(s)).filter(Boolean)
            : (staticProgram?.trainingApproach ?? DEFAULT_PDF_APPROACH),
        relatedSlugs: staticProgram?.relatedSlugs ?? [],
        scheduleAndFeeNote: sanitizeEditableCmsText(
          cmsRecord?.scheduleAndFeeNote,
          staticProgram?.scheduleAndFeeNote ?? 'To be confirmed',
        ),
      }
    : undefined;

  useDocumentTitle(program ? program.title : 'Program Not Found');

  if (!program) {
    return (
      <div>
        <PageHero
          pageKey="programs"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Programs', to: '/programs' },
            { label: 'Unavailable' },
          ]}
          kicker="Training Programs"
          title="Program Not Found"
          description="The requested training program is not active or could not be found."
          actions={
            <Button to="/programs" variant="primary" size="lg" shape="pill">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>All Programs</span>
            </Button>
          }
        />

        <PageContainer className="mt-10 sm:mt-14">
          <Card className="mx-auto max-w-xl text-center space-y-4" padding="lg">
            <p className="text-xs font-bold uppercase tracking-wider text-[#C8202B] dark:text-[#D5A52B]">
              Program Not Found
            </p>
            <h2 className="text-2xl font-bold text-[#07152C] dark:text-white">
              Requested Training Program Unavailable
            </h2>
            <p className="text-sm text-[#475569] dark:text-[#B4C4DC]">
              The program path you entered does not match an active training track. Return to the
              programs directory to view confirmed training areas.
            </p>
            <div className="pt-2 flex justify-center">
              <Button to="/programs" variant="primary">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to All Programs</span>
              </Button>
            </div>
          </Card>
        </PageContainer>
      </div>
    );
  }

  const relatedPrograms = TRAINING_PROGRAMS_DATA.filter(
    (item) => program.relatedSlugs.includes(item.slug) && isProgramSlugPublished(item.slug),
  ).map((item) => {
    const relatedCms = state.programs.find((p) => p.id === item.programId);
    if (!relatedCms) return item;
    return {
      ...item,
      title: sanitizeConfirmedText(relatedCms.title) || item.title,
      focusLabel: sanitizeEditableCmsText(relatedCms.focusLabel, item.focusLabel),
      shortDescription: sanitizeEditableCmsText(relatedCms.description, item.shortDescription),
      skillsCovered:
        relatedCms.skillsCovered && relatedCms.skillsCovered.length > 0
          ? relatedCms.skillsCovered
          : item.skillsCovered,
    };
  });

  const additionalProgramRows = [
    {
      label: 'Schedule & Batch Timings',
      value: program.scheduleAndFeeNote,
    },
    {
      label: 'Individual Training & Progression Plans',
      value: sanitizeEditableCmsText(siteSettings.programsDetails?.progressionPlans),
    },
    {
      label: 'Additional Formats (Wicketkeeping, All-Rounder, Levels, 1-on-1 & Group)',
      value: sanitizeEditableCmsText(siteSettings.programsDetails?.additionalFormats),
    },
    {
      label: 'Hard-Ball Cricket Training',
      value: sanitizeEditableCmsText(siteSettings.programsDetails?.hardBallTraining),
    },
  ];

  const locationText =
    sanitizeConfirmedText(siteSettings.locationText) || 'Sabzazar, Lahore, Pakistan';

  return (
    <div>
      <PageHero
        pageKey="programs"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Programs', to: '/programs' },
          { label: program.title },
        ]}
        kicker={`${program.code} · ${program.category}`}
        title={program.title}
        description={program.introduction}
        actions={
          <>
            <Button to="/register" variant="primary" size="lg" shape="pill">
              Register for This Program
            </Button>
            <Button to="/admissions" variant="outlineLight" size="lg" shape="pill">
              Admissions Guide
            </Button>
            <Button to="/programs" variant="outlineLight" size="lg" shape="pill">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>All Programs</span>
            </Button>
          </>
        }
        aside={
          <div className="overflow-hidden rounded-[16px] border border-white/15 bg-[#050D1B]/90">
            {cmsRecord?.imagePath && (
              <div className="aspect-[16/9] w-full overflow-hidden border-b border-white/10">
                <MediaImage
                  src={cmsRecord.imagePath}
                  alt={program.title}
                  transform={cmsRecord.imageTransform}
                  fallbackLabel={program.title}
                  priority
                  className="h-full w-full"
                />
              </div>
            )}
            <div className="p-5 sm:p-6 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#D5A83C]">
                Track Focus
              </p>
              <p className="text-sm font-semibold text-white">{program.focusLabel}</p>
              <div className="border-t border-white/10 pt-3 text-xs leading-relaxed text-[#B4C4DC]">
                <strong className="text-white">Schedule &amp; Batch Placement:</strong>{' '}
                {program.scheduleAndFeeNote}
              </div>
            </div>
          </div>
        }
      />

      <PageContainer className="mt-10 sm:mt-14 space-y-12 sm:space-y-14">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#8B6508] dark:text-[#D5A52B]" aria-hidden="true" />
              <h2 className="text-xl font-bold text-[#07152C] dark:text-white">
                Confirmed Training Focus
              </h2>
            </div>
            {program.skillsCovered.length > 0 ? (
              <ul className="space-y-3 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
                {program.skillsCovered.map((skill) => (
                  <li
                    key={skill}
                    className="flex items-start gap-2.5 text-sm text-[#475569] dark:text-[#B4C4DC]"
                  >
                    <span
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#07152C] dark:bg-[#D5A52B]"
                      aria-hidden="true"
                    />
                    <span>{skill}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="border-t border-[#E2E8F0] pt-4 text-sm text-[#475569] dark:border-white/10 dark:text-[#B4C4DC]">
                To be confirmed
              </p>
            )}
          </Card>

          <Card padding="lg" className="space-y-4">
            <div className="flex items-center gap-2.5">
              <ClipboardCheck className="h-5 w-5 text-[#C8202B] dark:text-[#D5A52B]" aria-hidden="true" />
              <h2 className="text-xl font-bold text-[#07152C] dark:text-white">
                Training Approach
              </h2>
            </div>
            <ol className="space-y-3 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
              {program.trainingApproach.map((step, idx) => (
                <li
                  key={step}
                  className="flex items-start gap-3 text-sm text-[#475569] dark:text-[#B4C4DC]"
                >
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-[#07152C] text-xs font-bold text-[#D5A52B] dark:bg-[#162B4D]">
                    {idx + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <Card padding="lg" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <Layers className="h-5 w-5 text-[#C8202B] dark:text-[#D5A83C]" aria-hidden="true" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C8202B] dark:text-[#D5A83C]">
                Program Scope &amp; Confirmation Status
              </p>
              <h2 className="text-xl font-bold text-[#07152C] dark:text-white">
                Additional Program Details
              </h2>
            </div>
          </div>

          <dl className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0] dark:divide-white/10 dark:border-white/10">
            {additionalProgramRows.map((row) => (
              <div
                key={row.label}
                className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
              >
                <dt className="text-sm font-semibold text-[#07152C] dark:text-white">
                  {row.label}
                </dt>
                <dd className="text-sm font-medium text-[#475569] dark:text-[#C8D5E8] sm:text-right">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </Card>

        {relatedPrograms.length > 0 && (
          <section aria-labelledby="related-programs-heading" className="space-y-6">
            <SectionHeader
              id="related-programs-heading"
              kicker="Continue Exploring"
              title="Other Confirmed Training Areas"
              description="Additional core tape-ball training areas at SK Tape Ball Academy."
            />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {relatedPrograms.map((related) => (
                <ProgramCard key={related.slug} program={related} />
              ))}
            </div>
          </section>
        )}

        <CtaBanner
          title={`Interested in ${program.title}?`}
          description={`Review our admissions guide or submit a registration application for ${locationText}.`}
          primaryLabel="Register Now"
          primaryTo="/register"
          secondaryLabel="Admissions Guide"
          secondaryTo="/admissions"
        />
      </PageContainer>
    </div>
  );
}
