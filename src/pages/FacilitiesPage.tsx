import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  Dumbbell,
  Expand,
  ExternalLink,
  HeartPulse,
  MapPin,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { CONFIRMED_PROGRAM_IDS, useAcademyState } from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import type { AdminFacilityItem } from '@/src/types/admin';
import { cn } from '@/src/utils/cn';
import { sanitizeConfirmedText, sanitizeExternalUrl } from '@/src/utils/validation';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { RevealSection } from '@/src/components/motion/MotionPrimitives';
import { Button } from '@/src/components/ui/Button';
import { ImageLightboxModal } from '@/src/components/ui/ImageLightboxModal';
import { buildMediaTransformStyle, MediaImage } from '@/src/components/ui/MediaImage';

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
  const { siteSettings } = state;
  const prefersReduced = useReducedMotion();

  const [heroBgError, setHeroBgError] = useState(false);
  const [selectedFacility, setSelectedFacility] = useState<AdminFacilityItem | null>(null);

  const facilitiesHeroBg = siteSettings.pageHeroBackgrounds?.facilities;
  const facilitiesHeroBgSrc = facilitiesHeroBg?.src?.trim() || null;

  useEffect(() => {
    setHeroBgError(false);
  }, [facilitiesHeroBgSrc]);

  const hasHeroBg = Boolean(facilitiesHeroBgSrc) && !heroBgError;
  const academyName = sanitizeConfirmedText(siteSettings.academyName) || 'SK Tape Ball Academy';
  const locationText =
    sanitizeConfirmedText(siteSettings.locationText) || 'Sabzazar, Lahore, Pakistan';
  const launchedNote =
    sanitizeConfirmedText(siteSettings.launchedNote) || 'Launched 18 August 2024 in Faisalabad';
  const safeMapHref = sanitizeExternalUrl(siteSettings.mapUrl);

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

  const corePrograms = useMemo(
    () =>
      state.programs.filter(
        (program) => CONFIRMED_PROGRAM_IDS.has(program.id) && program.published,
      ),
    [state.programs],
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
      {/* Full-Bleed Edge-to-Edge Hero Directly Beneath Navigation (Aligned to Home Hero) */}
      <section
        aria-labelledby="facilities-hero-heading"
        className="relative w-full overflow-hidden border-b border-white/10 bg-gradient-to-br from-[#07152C] via-[#101D35] to-[#050D1B] text-white"
      >
        {hasHeroBg && facilitiesHeroBgSrc ? (
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <img
              src={facilitiesHeroBgSrc}
              alt=""
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setHeroBgError(true)}
              style={buildMediaTransformStyle(facilitiesHeroBg?.transform)}
              className="h-full w-full"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#050D1B]/96 via-[#07152C]/88 to-[#07152C]/55 sm:via-[#07152C]/72 sm:to-[#07152C]/15" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#050D1B]/80 via-transparent to-[#07152C]/35" />
          </div>
        ) : (
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div
              className="absolute inset-0 opacity-40"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)',
                backgroundSize: '64px 64px',
              }}
            />
            <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#D5A83C]/14 blur-3xl" />
            <div className="absolute -left-24 -bottom-24 h-64 w-64 rounded-full bg-[#1E3F73]/30 blur-3xl" />
            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#D5A83C]/60 to-transparent" />
          </div>
        )}

        <PageContainer className="relative z-10 flex min-h-[340px] sm:min-h-[420px] lg:min-h-[460px] items-center py-12 sm:py-16 lg:py-20">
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
              <span className="text-[#D5A83C] font-semibold">Facilities</span>
            </nav>

            <h1
              id="facilities-hero-heading"
              className="font-display text-4xl sm:text-5xl lg:text-[4rem] font-extrabold uppercase leading-[0.95] tracking-tight text-white [text-wrap:balance] drop-shadow-[0_2px_14px_rgba(5,13,27,0.65)]"
            >
              Facilities
            </h1>

            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-[2px] w-7 bg-[#D5A83C]" />
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D5A83C]">
                {academyName}
              </span>
            </div>

            <p className="max-w-lg text-sm sm:text-base lg:text-[17px] leading-relaxed text-[#E2E8F0] drop-shadow-[0_1px_8px_rgba(5,13,27,0.6)]">
              Confirmed ground infrastructure and training environment in {locationText}.
            </p>
          </motion.div>
        </PageContainer>
      </section>

      <PageContainer className="mt-10 sm:mt-14 space-y-12 sm:space-y-16">
        {confirmedFacilities.length === 0 ? (
          <>
            <section aria-labelledby="facilities-empty-heading">
              <div className="rounded-[18px] border border-[#E2E8F0] bg-white px-6 py-10 sm:px-10 sm:py-12 shadow-[var(--shadow-card)] dark:border-white/12 dark:bg-gradient-to-b dark:from-[#102342] dark:to-[#09172E]">
                <div className="mx-auto flex max-w-lg flex-col items-center text-center space-y-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-[14px] border border-[#D5A83C]/45 bg-[#07152C] text-[#D5A83C]">
                    <Building2 className="h-5 w-5" aria-hidden="true" />
                  </div>

                  <div className="space-y-2">
                    <h2
                      id="facilities-empty-heading"
                      className="text-xl font-bold tracking-tight text-[#07152C] dark:text-white"
                    >
                      Facility Details Pending Confirmation
                    </h2>
                    <p className="text-sm leading-relaxed text-[#475569] dark:text-[#C8D5E8]">
                      Verified ground, practice net, equipment, and player amenity details will
                      appear here once confirmed and published by academy administration.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    <Button to="/contact" variant="primary" size="md" shape="pill">
                      <span>Contact Academy</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button to="/register" variant="outline" size="md" shape="pill">
                      <span>Register Now</span>
                    </Button>
                  </div>
                </div>
              </div>
            </section>

            {/* PDF-Confirmed Ground Location & Training Areas Context */}
            <section aria-labelledby="confirmed-context-heading" className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-6 rounded-[18px] border border-[#E2E8F0] bg-white p-6 sm:p-8 space-y-5 shadow-[var(--shadow-card)] dark:border-white/12 dark:bg-[#0F213B] dark:shadow-none">
                <div className="space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C8202B] dark:text-[#D5A83C]">
                    Operating Ground
                  </p>
                  <h2
                    id="confirmed-context-heading"
                    className="text-xl font-bold text-[#07152C] dark:text-white"
                  >
                    Academy Location
                  </h2>
                </div>

                <div className="space-y-3 border-t border-[#E2E8F0] pt-4 text-sm text-[#475569] dark:border-white/10 dark:text-[#B4C4DC]">
                  <p className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C8202B] dark:text-[#D5A83C]" aria-hidden="true" />
                    <span>
                      <strong className="text-[#07152C] dark:text-white">Current Location:</strong>{' '}
                      {locationText}
                    </span>
                  </p>
                  <p className="flex items-start gap-2.5">
                    <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#9A6F0C] dark:text-[#D5A83C]" aria-hidden="true" />
                    <span>{launchedNote}</span>
                  </p>
                </div>

                {safeMapHref && (
                  <div className="pt-1">
                    <a
                      href={safeMapHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full bg-[#D5A83C] px-5 py-2.5 text-xs font-semibold text-[#050D1B] hover:bg-[#E1B63E]"
                    >
                      <span>Open Ground Directions</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                )}
              </div>

              <div className="lg:col-span-6 rounded-[18px] border border-[#E2E8F0] bg-white p-6 sm:p-8 space-y-5 shadow-[var(--shadow-card)] dark:border-white/12 dark:bg-[#0F213B] dark:shadow-none">
                <div className="space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C8202B] dark:text-[#D5A83C]">
                    Confirmed Coaching Areas
                  </p>
                  <h2 className="text-xl font-bold text-[#07152C] dark:text-white">
                    Structured Training Focus
                  </h2>
                </div>

                <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 border-t border-[#E2E8F0] pt-4 text-sm text-[#334155] dark:border-white/10 dark:text-[#C8D5E8]">
                  {(corePrograms.length > 0
                    ? corePrograms.map((p) => p.title)
                    : ['Fitness', 'Tape Ball Batting', 'Tape Ball Bowling', 'Fielding']
                  ).map((label) => (
                    <li key={label} className="flex items-center gap-2 font-medium">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#D5A83C]" aria-hidden="true" />
                      <span>{label}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-1">
                  <Button to="/programs" variant="outline" size="sm" shape="pill">
                    <span>Explore Programs</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </section>
          </>
        ) : (
          <>
            {/* Alternating 2-Column Architectural Rows for Confirmed Facilities With Uploaded Photos */}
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

            {/* 3-Column Specification Grid for Confirmed Text Facilities */}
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

            {/* Compact Confirmed Location & Enquiry Band */}
            <section
              aria-label="Ground inquiries"
              className="rounded-[18px] border border-[#E2E8F0] bg-gradient-to-br from-[#07152C] via-[#0F213B] to-[#050D1B] p-6 sm:p-8 text-white dark:border-white/12"
            >
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#D5A83C]">
                    {locationText}
                  </p>
                  <h2 className="text-xl sm:text-2xl font-bold text-white">
                    Questions About Ground Access or Admissions?
                  </h2>
                  <p className="text-sm text-[#C8D5E8]">
                    {launchedNote}. Contact our academy desk or submit an online application.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  {safeMapHref && (
                    <a
                      href={safeMapHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-11 items-center gap-2 rounded-full border border-white/25 px-5 text-xs font-semibold text-white hover:bg-white/10"
                    >
                      <span>Open Map</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                  <Button to="/contact" variant="primary" size="md" shape="pill">
                    <span>Contact Us</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </section>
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
