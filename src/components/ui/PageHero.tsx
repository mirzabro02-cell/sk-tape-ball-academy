import { useEffect, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { useLocation } from 'react-router-dom';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { buildMediaTransformStyle } from './MediaImage';
import { Breadcrumbs, type BreadcrumbItem } from './Breadcrumbs';

export interface PageHeroProps {
  breadcrumbs?: BreadcrumbItem[];
  kicker: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  aside?: ReactNode;
  pageKey?: string;
}

const LEGAL_SEGMENTS = new Set([
  'privacy-policy',
  'privacy',
  'terms',
  'admission-policy',
  'refund-policy',
  'child-safety',
  'photography-consent',
]);

function resolvePageKeyFromPath(pathname: string): string | null {
  const segment = pathname.replace(/^\/+/, '').split('/')[0]?.toLowerCase() ?? '';
  if (!segment) return null;
  if (segment === 'updates' || segment === 'blog') return 'updates';
  if (segment === 'players') return 'achievements';
  if (segment === 'registration-confirmation') return 'admissions';
  if (segment === 'application-status') return 'application-status';
  if (LEGAL_SEGMENTS.has(segment)) return 'legal';
  return segment;
}

export function PageHero({
  breadcrumbs,
  kicker,
  title,
  description,
  actions,
  aside,
  pageKey,
}: PageHeroProps) {
  const prefersReduced = useReducedMotion();
  const location = useLocation();
  const { state } = useAcademyState();
  const [bgError, setBgError] = useState(false);

  const resolvedKey = pageKey ?? resolvePageKeyFromPath(location.pathname);
  const configuredBg =
    resolvedKey === 'home'
      ? state.siteSettings.heroMedia
      : resolvedKey
        ? state.siteSettings.pageHeroBackgrounds?.[resolvedKey]
        : undefined;
  const bgSrc = configuredBg?.src?.trim() || null;

  useEffect(() => {
    setBgError(false);
  }, [bgSrc]);

  const hasCustomBg = Boolean(bgSrc) && !bgError;

  return (
    <section
      aria-label={title}
      className="relative w-full overflow-hidden border-b border-white/10 bg-gradient-to-br from-[#07152C] via-[#101D35] to-[#050D1B] text-white"
    >
      {hasCustomBg && bgSrc ? (
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {(() => {
            const isDefaultReviewsCrop =
              resolvedKey === 'reviews' &&
              configuredBg?.transform?.fit === 'cover' &&
              configuredBg?.transform?.posX === 60 &&
              configuredBg?.transform?.posY === 42 &&
              (configuredBg?.transform?.scale ?? 1) === 1;
            const imgStyle = isDefaultReviewsCrop
              ? { objectFit: 'cover' as const }
              : buildMediaTransformStyle(configuredBg?.transform);

            return (
              <img
                src={bgSrc}
                alt=""
                loading="eager"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setBgError(true)}
                style={imgStyle}
                className={
                  isDefaultReviewsCrop
                    ? 'h-full w-full object-[50%_30%] md:object-[58%_38%] lg:object-[64%_42%]'
                    : 'h-full w-full'
                }
              />
            );
          })()}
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

      <PageContainer className="relative z-10 flex min-h-[300px] sm:min-h-[360px] lg:min-h-[400px] items-center py-10 sm:py-14">
        <div
          className={
            aside ? 'grid w-full grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center' : 'w-full'
          }
        >
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReduced ? 0 : 0.34, ease: [0.22, 1, 0.36, 1] }}
            className={aside ? 'lg:col-span-7 max-w-2xl space-y-4' : 'max-w-2xl space-y-4'}
          >
            {breadcrumbs && breadcrumbs.length > 0 && (
              <Breadcrumbs items={breadcrumbs} tone="dark" />
            )}

            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-[2px] w-7 bg-[#D5A83C]" />
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#D5A83C]">
                {kicker}
              </p>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-extrabold uppercase leading-[0.98] tracking-tight text-white [text-wrap:balance] drop-shadow-[0_2px_14px_rgba(5,13,27,0.65)]">
              {title}
            </h1>

            {description && (
              <p className="max-w-xl text-sm sm:text-base lg:text-[17px] leading-relaxed text-[#E2E8F0] drop-shadow-[0_1px_8px_rgba(5,13,27,0.6)]">
                {description}
              </p>
            )}

            {actions && <div className="flex flex-wrap items-center gap-3.5 pt-1">{actions}</div>}
          </motion.div>

          {aside && <div className="lg:col-span-5">{aside}</div>}
        </div>
      </PageContainer>
    </section>
  );
}
