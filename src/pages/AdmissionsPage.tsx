import { ArrowRight, ClipboardList, ShieldCheck } from 'lucide-react';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { sanitizeConfirmedText, sanitizeEditableCmsText } from '@/src/utils/validation';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { RevealSection } from '@/src/components/motion/MotionPrimitives';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { PageHero } from '@/src/components/ui/PageHero';
import { SectionHeader } from '@/src/components/ui/SectionHeader';

const REGISTRATION_FIELDS_SUMMARY = [
  'Student full name and date of birth',
  'City / area and optional contact details',
  'Parent or guardian name, relationship, and phone / WhatsApp (required for under-18 applicants)',
  'Preferred training program, prior cricket experience, and preferred batch window',
  'Privacy consent and optional separate photography consent',
] as const;

export function AdmissionsPage() {
  useDocumentTitle('Admissions');
  const { state } = useAcademyState();
  const { siteSettings, websiteSections } = state;

  const section = websiteSections.find((s) => s.id === 'admissions');
  const kicker = sanitizeEditableCmsText(section?.subheadline, 'Admissions & Registration Guide');
  const title = sanitizeEditableCmsText(section?.headline, 'Admissions');
  const description = sanitizeEditableCmsText(
    section?.bodyNotes,
    'Admission requirements, application details, and registration access for SK Tape Ball Academy in Sabzazar, Lahore.',
  );

  const locationText =
    sanitizeConfirmedText(siteSettings.locationText) || 'Sabzazar, Lahore, Pakistan';
  const details = siteSettings.admissionsDetails;

  const eligibilityFields = [
    { label: 'Who Can Join', value: sanitizeEditableCmsText(details.whoCanJoin) },
    { label: 'Minimum & Maximum Age', value: sanitizeEditableCmsText(details.ageRange) },
    { label: 'Age Groups / Categories', value: sanitizeEditableCmsText(details.ageGroups) },
    {
      label: 'Previous Experience Policy',
      value: sanitizeEditableCmsText(details.previousExperience),
    },
    {
      label: 'Eligibility & Safety Requirements',
      value: sanitizeEditableCmsText(details.eligibilitySafety),
    },
  ];

  const processFields = [
    { label: 'Admission Process', value: sanitizeEditableCmsText(details.admissionProcess) },
    { label: 'Trial Session Availability', value: sanitizeEditableCmsText(details.trialSessions) },
    { label: 'Required Documents', value: sanitizeEditableCmsText(details.requiredDocuments) },
    {
      label: 'Who Receives Applications',
      value: sanitizeEditableCmsText(details.whoReceivesApplications),
    },
    {
      label: 'Who Confirms Admission',
      value: sanitizeEditableCmsText(details.whoConfirmsAdmission),
    },
  ];

  return (
    <div>
      <PageHero
        pageKey="admissions"
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Admissions' }]}
        kicker={kicker}
        title={title}
        description={description}
        actions={
          <>
            <Button to="/register" variant="primary" size="lg" shape="pill">
              <span>Apply Now (Register)</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button to="/application-status" variant="outlineLight" size="lg" shape="pill">
              Track Application
            </Button>
          </>
        }
      />

      <PageContainer className="mt-10 sm:mt-14 space-y-12 sm:space-y-14">
        <RevealSection>
          <section aria-labelledby="admissions-details-heading" className="space-y-8">
            <SectionHeader
              id="admissions-details-heading"
              kicker="Eligibility & Process"
              title="Admissions Overview"
              description={`Official eligibility standards and admission procedures for ${locationText}.`}
            />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-6 space-y-5" padding="lg">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-5 w-5 text-[#D5A83C]" aria-hidden="true" />
                  <h2 className="text-xl font-bold text-[#07152C] dark:text-white">
                    Students &amp; Eligibility
                  </h2>
                </div>

                <dl className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0] dark:divide-white/10 dark:border-white/10">
                  {eligibilityFields.map((item) => (
                    <div
                      key={item.label}
                      className="py-3.5 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                    >
                      <dt className="text-sm font-semibold text-[#07152C] dark:text-white">
                        {item.label}
                      </dt>
                      <dd className="text-sm text-[#475569] dark:text-[#C8D5E8] sm:text-right">
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </Card>

              <Card className="lg:col-span-6 space-y-5" padding="lg">
                <div className="flex items-center gap-2.5">
                  <ClipboardList className="h-5 w-5 text-[#D5A83C]" aria-hidden="true" />
                  <h2 className="text-xl font-bold text-[#07152C] dark:text-white">
                    Process &amp; Trial Booking
                  </h2>
                </div>

                <dl className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0] dark:divide-white/10 dark:border-white/10">
                  {processFields.map((item) => (
                    <div
                      key={item.label}
                      className="py-3.5 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                    >
                      <dt className="text-sm font-semibold text-[#07152C] dark:text-white">
                        {item.label}
                      </dt>
                      <dd className="text-sm text-[#475569] dark:text-[#C8D5E8] sm:text-right">
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </Card>
            </div>
          </section>
        </RevealSection>

        <RevealSection>
          <section aria-labelledby="registration-fields-heading">
            <Card tone="navy" padding="lg" className="space-y-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#D5A83C]">
                    Online Registration
                  </p>
                  <h2
                    id="registration-fields-heading"
                    className="text-xl font-bold text-white"
                  >
                    Information Collected on the Registration Form
                  </h2>
                </div>
                <div className="flex flex-wrap gap-3">
                  {state.legalDocuments.some(
                    (doc) => doc.slug === 'admission-policy' && doc.published,
                  ) && (
                    <Button to="/admission-policy" variant="outlineLight" size="sm" shape="pill">
                      Admission Policy
                    </Button>
                  )}
                  <Button to="/register" variant="primary" size="sm" shape="pill">
                    <span>Open Form</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>

              <ul className="grid grid-cols-1 gap-2.5 border-t border-white/10 pt-4 sm:grid-cols-2">
                {REGISTRATION_FIELDS_SUMMARY.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-[#E2E8F0]">
                    <span
                      aria-hidden="true"
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D5A83C]"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        </RevealSection>
      </PageContainer>
    </div>
  );
}
