import { useCallback, useMemo, useState } from 'react';
import {
  Building2,
  Dumbbell,
  Expand,
  HeartPulse,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import type { AdminFacilityItem } from '@/src/types/admin';
import { cn } from '@/src/utils/cn';
import { sanitizeConfirmedText, sanitizeEditableCmsText } from '@/src/utils/validation';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { RevealSection } from '@/src/components/motion/MotionPrimitives';
import { ImageLightboxModal } from '@/src/components/ui/ImageLightboxModal';
import { MediaImage } from '@/src/components/ui/MediaImage';
import { PageHero } from '@/src/components/ui/PageHero';

function isConfirmedFacility(item: AdminFacilityItem): boolean {
  if (!item.published) return false;
  const cleanTitle = sanitizeConfirmedText(item.title);
  const cleanDescription = sanitizeConfirmedText(item.description);
  return Boolean(cleanTitle && cleanDescription);
}

function getCategoryIcon(category: AdminFacilityItem['category']) {
  if (category === 'Training Equipment') return Wrench;
  if (category === 'Fitness & Conditioning') return Dumbbell;
  if (category === 'Player Amenities') return HeartPulse;
  return ShieldCheck;
}

export function FacilitiesPage() {
  useDocumentTitle('Facilities');
  const { state } = useAcademyState();
  const { siteSettings, websiteSections } = state;

  const [selectedFacility, setSelectedFacility] = useState<AdminFacilityItem | null>(null);

  const section = websiteSections.find((s) => s.id === 'facilities');
  const kicker = sanitizeEditableCmsText(section?.subheadline, 'Training Ground & Infrastructure');
  const title = sanitizeEditableCmsText(section?.headline, 'Facilities');
  const locationText =
    sanitizeConfirmedText(siteSettings.locationText) || 'Sabzazar, Lahore, Pakistan';
  const description = sanitizeEditableCmsText(
    section?.bodyNotes,
    `Confirmed ground infrastructure and player facilities in ${locationText}.`,
  );
  const availabilityStatus = sanitizeEditableCmsText(
    siteSettings.facilitiesDetails?.availabilityStatus,
  );

  const confirmedFacilities = useMemo(
    () => state.facilities.filter(isConfirmedFacility),
    [state.facilities],
  );

  const facilitiesWithPhoto = useMemo(
    () => confirmedFacilities.filter((item) => Boolean(item.imagePath?.trim())),
    [confirmedFacilities],
  );

  const facilitiesTextOnly = useMemo(
    () => confirmedFacilities.filter((item) => !item.imagePath?.trim()),
    [confirmedFacilities],
  );

  const selectedPhotoIndex = selectedFacility
    ? facilitiesWithPhoto.findIndex((item) => item.id === selectedFacility.id)
    : -1;

  const stepPhoto = useCallback(
    (direction: -1 | 1) => {
      if (!selectedFacility || facilitiesWithPhoto.length <= 1) return;
      const currentIdx = facilitiesWithPhoto.findIndex((item) => item.id === selectedFacility.id);
      if (currentIdx === -1) return;
      const nextIdx =
        (currentIdx + direction + facilitiesWithPhoto.length) % facilitiesWithPhoto.length;
      setSelectedFacility(facilitiesWithPhoto[nextIdx]);
    },
    [selectedFacility, facilitiesWithPhoto],
  );

  return (
    <div>
      <PageHero
        pageKey="facilities"
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Facilities' }]}
        kicker={kicker}
        title={title}
        description={description}
      />

      <PageContainer className="mt-10 sm:mt-14 space-y-12 sm:space-y-16">
        {confirmedFacilities.length === 0 ? (
          <section aria-labelledby="facilities-empty-heading">
            <div className="rounded-[18px] border border-[#E2E8F0] bg-white px-6 py-9 sm:px-10 sm:py-11 shadow-[var(--shadow-card)] dark:border-white/12 dark:bg-gradient-to-b dark:from-[#102342] dark:to-[#09172E]">
              <div className="mx-auto flex max-w-lg flex-col items-center text-center space-y-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-[#D5A83C]/45 bg-[#07152C] text-[#D5A83C]">
                  <Building2 className="h-5 w-5" aria-hidden="true" />
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C8202B] dark:text-[#D5A83C]">
                    Facilities Overview
                  </p>
                  <h2
                    id="facilities-empty-heading"
                    className="text-lg sm:text-xl font-bold tracking-tight text-[#07152C] dark:text-white"
                  >
                    Facilities Availability: {availabilityStatus}
                  </h2>
                  <p className="text-sm leading-relaxed text-[#475569] dark:text-[#C8D5E8]">
                    Confirmed ground, practice nets, equipment, fitness area, and player facility
                    details for {locationText} will appear here once approved and published by
                    academy administration.
                  </p>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <>
            {facilitiesWithPhoto.length > 0 && (
              <RevealSection>
                <section aria-labelledby="facilities-zones-heading" className="space-y-12">
                  <div className="border-b border-[#E2E8F0] pb-5 dark:border-white/10">
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C8202B] dark:text-[#D5A83C]">
                      Confirmed Infrastructure
                    </p>
                    <h2
                      id="facilities-zones-heading"
                      className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#07152C] dark:text-white"
                    >
                      Ground &amp; Training Zones
                    </h2>
                  </div>

                  <div className="space-y-10 sm:space-y-12">
                    {facilitiesWithPhoto.map((item, idx) => {
                      const isReversed = idx % 2 === 1;
                      const zoneNumber = String(idx + 1).padStart(2, '0');
                      return (
                        <article
                          key={item.id}
                          className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:gap-12 lg:items-center"
                        >
                          <div className={cn('lg:col-span-6', isReversed && 'lg:order-2')}>
                            <button
                              type="button"
                              onClick={() => setSelectedFacility(item)}
                              className="group relative block aspect-video w-full overflow-hidden rounded-[16px] border border-[#E2E8F0] bg-[#07152C] text-left transition-[border-color,box-shadow] duration-200 hover:border-[#D5A83C] hover:shadow-[0_16px_34px_-16px_rgba(213,168,60,0.35)] dark:border-white/12 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5A83C]"
                            >
                              <MediaImage
                                src={item.imagePath}
                                alt={item.title}
                                transform={item.imageTransform}
                                fallbackLabel={item.title}
                                className="h-full w-full"
                                imgClassName="group-hover:scale-[1.03] transition-transform duration-300 ease-out"
                              />
                              <span
                                aria-hidden="true"
                                className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-white/15 bg-[#050D1B]/80 text-[#D5A83C] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
                              >
                                <Expand className="h-4 w-4" />
                              </span>
                            </button>
                          </div>

                          <div
                            className={cn(
                              'lg:col-span-6 space-y-4',
                              isReversed && 'lg:order-1',
                            )}
                          >
                            <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#9A6F0C] dark:text-[#D5A83C]">
                              {zoneNumber} / {item.category}
                            </p>
                            <h3 className="text-2xl font-extrabold tracking-tight text-[#07152C] dark:text-white">
                              {item.title}
                            </h3>
                            <div aria-hidden="true" className="h-0.5 w-12 bg-[#D5A83C]" />
                            <p className="text-sm sm:text-base leading-relaxed text-[#475569] dark:text-[#C8D5E8]">
                              {item.description}
                            </p>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              </RevealSection>
            )}

            {facilitiesTextOnly.length > 0 && (
              <RevealSection>
                <section
                  aria-labelledby="facilities-specs-heading"
                  className={cn(
                    'space-y-8',
                    facilitiesWithPhoto.length > 0 &&
                      'border-t border-[#E2E8F0] pt-10 dark:border-white/10',
                  )}
                >
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C8202B] dark:text-[#D5A83C]">
                      Confirmed Specifications
                    </p>
                    <h2
                      id="facilities-specs-heading"
                      className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#07152C] dark:text-white"
                    >
                      Ground, Equipment &amp; Player Support
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {facilitiesTextOnly.map((item, idx) => {
                      const Icon = getCategoryIcon(item.category);
                      const specCode = `SPEC ${String(idx + 1).padStart(2, '0')}`;
                      return (
                        <article
                          key={item.id}
                          className="flex flex-col gap-3.5 rounded-[16px] border border-[#E2E8F0] bg-white p-6 shadow-[var(--shadow-card)] dark:border-white/12 dark:bg-[#0F213B] dark:shadow-none"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#07152C]/15 bg-[#F4F6FA] text-[#9A6F0C] dark:border-white/15 dark:bg-[#07152C] dark:text-[#D5A83C]">
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </div>
                            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#9EB2CE]">
                              {specCode}
                            </span>
                          </div>

                          <div className="space-y-1">
                            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C8202B] dark:text-[#D5A83C]">
                              {item.category}
                            </p>
                            <h3 className="text-lg font-bold text-[#07152C] dark:text-white">
                              {item.title}
                            </h3>
                          </div>

                          <p className="text-sm leading-relaxed text-[#475569] dark:text-[#B4C4DC]">
                            {item.description}
                          </p>
                        </article>
                      );
                    })}
                  </div>
                </section>
              </RevealSection>
            )}
          </>
        )}
      </PageContainer>

      <ImageLightboxModal
        item={
          selectedFacility && selectedFacility.imagePath
            ? {
                src: selectedFacility.imagePath,
                alt: selectedFacility.title,
                title: selectedFacility.title,
                category: selectedFacility.category,
                caption: selectedFacility.description,
              }
            : null
        }
        onClose={() => setSelectedFacility(null)}
        onStep={stepPhoto}
        canNavigate={facilitiesWithPhoto.length > 1}
        counterLabel={
          selectedPhotoIndex >= 0
            ? `${selectedPhotoIndex + 1} / ${facilitiesWithPhoto.length}`
            : undefined
        }
        closeLabel="Close facility image viewer"
      />
    </div>
  );
}
