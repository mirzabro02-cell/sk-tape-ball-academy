import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { sanitizeEditableCmsText } from '@/src/utils/validation';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { RevealSection, StaggerGrid, StaggerItem } from '@/src/components/motion/MotionPrimitives';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { PageHero } from '@/src/components/ui/PageHero';
import { SectionHeader } from '@/src/components/ui/SectionHeader';

export function FeesPage() {
  useDocumentTitle('Fees & Plans');
  const { state } = useAcademyState();
  const { siteSettings, websiteSections } = state;

  const section = websiteSections.find((s) => s.id === 'fees');
  const kicker = sanitizeEditableCmsText(section?.subheadline, 'Membership & Fee Structure');
  const title = sanitizeEditableCmsText(section?.headline, 'Fees & Plans');
  const description = sanitizeEditableCmsText(
    section?.bodyNotes,
    'Academy fee details, packages, and payment policies published by SK Tape Ball Academy.',
  );

  const activePackages = state.feePackages.filter((pkg) => pkg.status === 'Active');
  const showPublishedPackages = siteSettings.showPublicFees && activePackages.length > 0;
  const details = siteSettings.feesDetails;

  const feeFields = [
    {
      label: 'Public Fee Display Preference',
      value: sanitizeEditableCmsText(details.publicFeeDisplayNote),
    },
    {
      label: 'Admission / Registration Fee',
      value: sanitizeEditableCmsText(details.admissionFee),
    },
    {
      label: 'Monthly Fee & Other Packages',
      value: sanitizeEditableCmsText(details.monthlyAndPackages),
    },
    {
      label: 'Trial Class Fee',
      value: sanitizeEditableCmsText(details.trialClassFee),
    },
    {
      label: 'Payment Methods',
      value: sanitizeEditableCmsText(details.paymentMethods),
    },
    {
      label: 'Due Dates, Discounts & Refund Policy',
      value: sanitizeEditableCmsText(details.dueDatesDiscountsRefund),
    },
  ];

  return (
    <div>
      <PageHero
        pageKey="fees"
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Fees & Plans' }]}
        kicker={kicker}
        title={title}
        description={description}
        actions={
          <>
            <Button to="/register" variant="primary" size="lg" shape="pill">
              Register Now
            </Button>
            <Button to="/admissions" variant="outlineLight" size="lg" shape="pill">
              Admissions Guide
            </Button>
          </>
        }
      />

      <PageContainer className="mt-10 sm:mt-14 space-y-12 sm:space-y-14">
        {showPublishedPackages && (
          <RevealSection>
            <section aria-labelledby="published-packages-heading" className="space-y-8">
              <SectionHeader
                id="published-packages-heading"
                kicker="Training Packages"
                title="Published Fee Plans"
                description="Official coaching packages currently published by SK Tape Ball Academy."
              />

              <StaggerGrid className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {activePackages.map((pkg, idx) => {
                  const highlighted = idx === 1;
                  return (
                    <StaggerItem key={pkg.id}>
                      <Card
                        tone={highlighted ? 'navy' : 'light'}
                        padding="lg"
                        className="h-full flex flex-col justify-between gap-6"
                      >
                        <div className="space-y-4">
                          <div className="space-y-1">
                            <p
                              className={`text-xs font-bold uppercase tracking-wider ${
                                highlighted
                                  ? 'text-[#D5A52B]'
                                  : 'text-[#C8202B] dark:text-[#D5A52B]'
                              }`}
                            >
                              {pkg.billingCycle || 'To be confirmed'}
                            </p>
                            <h3
                              className={`text-xl font-bold ${
                                highlighted ? 'text-white' : 'text-[#07152C] dark:text-white'
                              }`}
                            >
                              {pkg.name || 'To be confirmed'}
                            </h3>
                          </div>

                          <div
                            className={`rounded-[12px] border p-4 ${
                              highlighted
                                ? 'border-white/15 bg-[#050D1B]'
                                : 'border-[#E2E8F0] bg-[#F5F7FA] dark:border-white/10 dark:bg-[#07152C]'
                            }`}
                          >
                            <p
                              className={`text-lg font-bold ${
                                highlighted
                                  ? 'text-[#D5A52B]'
                                  : 'text-[#07152C] dark:text-[#D5A52B]'
                              }`}
                            >
                              {pkg.amountPlaceholder || 'To be confirmed'}
                            </p>
                            <p
                              className={`mt-1 text-xs ${
                                highlighted ? 'text-[#B4C4DC]' : 'text-[#64748B] dark:text-[#7F95B8]'
                              }`}
                            >
                              Scope: {pkg.programScope || 'To be confirmed'}
                            </p>
                          </div>
                        </div>

                        <Button
                          to="/register"
                          variant={highlighted ? 'primary' : 'secondary'}
                          fullWidth
                        >
                          Apply for This Track
                        </Button>
                      </Card>
                    </StaggerItem>
                  );
                })}
              </StaggerGrid>
            </section>
          </RevealSection>
        )}

        <RevealSection>
          <section aria-labelledby="fee-structure-heading" className="space-y-8">
            <SectionHeader
              id="fee-structure-heading"
              kicker="Fees, Packages & Payment"
              title="Fee & Payment Overview"
              description="Official fee breakdown and payment policy maintained by academy administration."
              action={
                state.legalDocuments.some(
                  (doc) => doc.slug === 'refund-policy' && doc.published,
                ) ? (
                  <Button to="/refund-policy" variant="outline" size="sm" shape="pill">
                    Refund Policy
                  </Button>
                ) : undefined
              }
            />

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {feeFields.map((item) => (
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
      </PageContainer>
    </div>
  );
}
