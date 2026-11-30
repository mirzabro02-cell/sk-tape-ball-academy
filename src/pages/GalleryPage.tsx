import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Expand, ExternalLink, Play, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { GALLERY_CATEGORIES, type GalleryCategory } from '@/src/data/activitiesContent';
import type { AdminMediaItem } from '@/src/types/admin';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { useScrollLock } from '@/src/hooks/useScrollLock';
import { cn } from '@/src/utils/cn';
import { isApprovedGalleryMedia } from '@/src/utils/gallery';
import { sanitizeConfirmedText, sanitizeExternalUrl } from '@/src/utils/validation';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { RevealSection } from '@/src/components/motion/MotionPrimitives';
import { Card } from '@/src/components/ui/Card';
import { ImageLightboxModal } from '@/src/components/ui/ImageLightboxModal';
import { buildMediaTransformStyle, MediaImage } from '@/src/components/ui/MediaImage';
import { SectionHeader } from '@/src/components/ui/SectionHeader';

export function GalleryPage() {
  useDocumentTitle('Gallery');
  const { state } = useAcademyState();
  const { siteSettings } = state;

  const [selectedCategory, setSelectedCategory] = useState<'All' | GalleryCategory>('All');
  const [lightboxItem, setLightboxItem] = useState<AdminMediaItem | null>(null);
  const [activeVideo, setActiveVideo] = useState<AdminMediaItem | null>(null);
  const [heroBgError, setHeroBgError] = useState(false);

  const galleryHeroBg = siteSettings.pageHeroBackgrounds?.gallery;
  const galleryHeroBgSrc = galleryHeroBg?.src?.trim() || null;

  useEffect(() => {
    setHeroBgError(false);
  }, [galleryHeroBgSrc]);

  const hasHeroBg = Boolean(galleryHeroBgSrc) && !heroBgError;
  const academyName = sanitizeConfirmedText(siteSettings.academyName) || 'SK Tape Ball Academy';

  const approvedMedia = useMemo(() => state.gallery.filter(isApprovedGalleryMedia), [state.gallery]);

  const publishedImages = useMemo(
    () => approvedMedia.filter((item) => item.mediaType === 'image'),
    [approvedMedia],
  );
  const publishedVideos = useMemo(
    () => approvedMedia.filter((item) => item.mediaType === 'video'),
    [approvedMedia],
  );
  const hasAnyApprovedMedia = publishedImages.length > 0 || publishedVideos.length > 0;

  const activePhotoCategories = useMemo(
    () =>
      GALLERY_CATEGORIES.filter(
        (cat) => cat === 'All' || publishedImages.some((item) => item.category === cat),
      ),
    [publishedImages],
  );

  useEffect(() => {
    if (selectedCategory !== 'All' && !activePhotoCategories.includes(selectedCategory)) {
      setSelectedCategory('All');
    }
  }, [selectedCategory, activePhotoCategories]);

  const filteredImages =
    selectedCategory === 'All'
      ? publishedImages
      : publishedImages.filter((item) => item.category === selectedCategory);

  useScrollLock(Boolean(activeVideo));

  useEffect(() => {
    if (!activeVideo) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setActiveVideo(null);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [activeVideo]);

  const stepLightbox = useCallback(
    (direction: -1 | 1) => {
      if (!lightboxItem || filteredImages.length <= 1) return;
      const currentIndex = filteredImages.findIndex((m) => m.id === lightboxItem.id);
      if (currentIndex === -1) return;
      const nextIndex = (currentIndex + direction + filteredImages.length) % filteredImages.length;
      setLightboxItem(filteredImages[nextIndex]);
    },
    [lightboxItem, filteredImages],
  );

  const selectedIndex = lightboxItem
    ? filteredImages.findIndex((m) => m.id === lightboxItem.id)
    : -1;

  const safeVideoHref = activeVideo
    ? sanitizeExternalUrl(activeVideo.videoUrl || activeVideo.assetPath)
    : null;

  return (
    <div>
      {/* Full-Bleed Edge-to-Edge Hero Directly Beneath Navigation */}
      <section
        aria-labelledby="gallery-hero-heading"
        className="relative w-full overflow-hidden border-b border-white/10 bg-gradient-to-br from-[#07152C] via-[#101D35] to-[#050D1B] text-white"
      >
        {hasHeroBg && galleryHeroBgSrc ? (
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <img
              src={galleryHeroBgSrc}
              alt=""
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setHeroBgError(true)}
              style={buildMediaTransformStyle(galleryHeroBg?.transform)}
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
              <span className="text-[#D5A83C] font-semibold">Gallery</span>
            </nav>

            <h1
              id="gallery-hero-heading"
              className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-extrabold uppercase leading-[0.98] tracking-tight text-white [text-wrap:balance] drop-shadow-[0_2px_14px_rgba(5,13,27,0.65)]"
            >
              Our Gallery
            </h1>

            <p className="max-w-xl text-sm sm:text-base lg:text-[17px] leading-relaxed text-[#E2E8F0] drop-shadow-[0_1px_8px_rgba(5,13,27,0.6)]">
              Approved photographs and video highlights from {academyName}.
            </p>
          </div>
        </PageContainer>
      </section>

      <PageContainer className="mt-10 sm:mt-14 space-y-12 sm:space-y-14">
        {!hasAnyApprovedMedia ? (
          <section aria-label="Gallery Status">
            <Card tone="muted" padding="lg" className="text-center space-y-2">
              <p className="text-base font-bold text-[#07152C] dark:text-white">
                No Approved Media Published Yet
              </p>
              <p className="text-sm text-[#475569] dark:text-[#B4C4DC]">
                Approved photos and videos uploaded by academy administration will appear here once published.
              </p>
            </Card>
          </section>
        ) : (
          <>
            {publishedImages.length > 0 && (
              <RevealSection>
                <section aria-labelledby="image-gallery-heading" className="space-y-8">
                  <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                    <SectionHeader
                      id="image-gallery-heading"
                      kicker="Photo Collection"
                      title="Academy Photographs"
                    />

                    {activePhotoCategories.length > 2 && (
                      <div
                        role="tablist"
                        aria-label="Filter gallery photos by category"
                        className="flex flex-wrap items-center gap-1.5 rounded-[12px] border border-[#E2E8F0] bg-white p-1.5 w-fit dark:border-white/10 dark:bg-[#0F213B]"
                      >
                        {activePhotoCategories.map((category) => (
                          <button
                            key={category}
                            type="button"
                            role="tab"
                            aria-selected={selectedCategory === category}
                            onClick={() => setSelectedCategory(category)}
                            className={cn(
                              'rounded-[8px] px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                              selectedCategory === category
                                ? 'bg-[#07152C] text-white dark:bg-[#D5A52B] dark:text-[#07152C]'
                                : 'text-[#64748B] hover:text-[#07152C] hover:bg-[#F5F7FA] dark:text-[#B4C4DC] dark:hover:text-white dark:hover:bg-white/5',
                            )}
                          >
                            {category}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredImages.map((item) => {
                      const cleanCaption = sanitizeConfirmedText(item.caption);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setLightboxItem(item)}
                          className="group relative overflow-hidden rounded-[16px] border border-[#E2E8F0] bg-white text-left shadow-[0_8px_24px_-14px_rgba(7,21,44,0.12)] transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[#D5A83C] hover:shadow-[0_16px_34px_-16px_rgba(213,168,60,0.38)] dark:border-white/12 dark:bg-[#0F213B] dark:shadow-none dark:hover:border-[#D5A83C]/80 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5A83C]"
                        >
                          <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#E2E8F0] bg-[#07152C] dark:border-white/10">
                            <MediaImage
                              src={item.assetPath}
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
                          </div>

                          <div className="p-5 space-y-1.5">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#C8202B] dark:text-[#D5A83C]">
                              {item.category}
                            </p>
                            <h2 className="text-base font-bold text-[#07152C] dark:text-white">
                              {item.title}
                            </h2>
                            {cleanCaption && (
                              <p className="text-xs leading-relaxed text-[#475569] dark:text-[#B4C4DC]">
                                {cleanCaption}
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </RevealSection>
            )}

            {publishedVideos.length > 0 && (
              <RevealSection>
                <section aria-labelledby="video-gallery-heading" className="space-y-8">
                  <SectionHeader
                    id="video-gallery-heading"
                    kicker="Video Highlights"
                    title="Academy Videos"
                  />

                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {publishedVideos.map((video) => {
                      const cleanCaption = sanitizeConfirmedText(video.caption);
                      return (
                        <Card
                          key={video.id}
                          interactive
                          padding="none"
                          className="overflow-hidden flex flex-col"
                        >
                          <button
                            type="button"
                            onClick={() => setActiveVideo(video)}
                            aria-label={`Play ${video.title}`}
                            className="group relative aspect-[16/10] w-full overflow-hidden border-b border-[#E2E8F0] bg-[#050D1B] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5A52B] dark:border-white/10"
                          >
                            <MediaImage
                              src={video.assetPath}
                              alt={video.title}
                              transform={video.imageTransform}
                              fallbackLabel={video.title}
                              className="h-full w-full"
                            />
                            <div className="absolute inset-0 flex items-center justify-center bg-[#050D1B]/35 transition-colors group-hover:bg-[#050D1B]/25">
                              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#D5A83C] text-[#050D1B] shadow-lg transition-transform duration-150 group-hover:scale-105">
                                <Play className="h-5 w-5 fill-current ml-0.5" aria-hidden="true" />
                              </span>
                            </div>
                          </button>

                          <div className="p-5 space-y-1.5">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#C8202B] dark:text-[#D5A83C]">
                              {video.category}
                            </p>
                            <h2 className="text-base font-bold text-[#07152C] dark:text-white">
                              {video.title}
                            </h2>
                            {cleanCaption && (
                              <p className="text-xs leading-relaxed text-[#475569] dark:text-[#B4C4DC]">
                                {cleanCaption}
                              </p>
                            )}
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </section>
              </RevealSection>
            )}
          </>
        )}
      </PageContainer>

      {/* Full Uncropped Image Lightbox */}
      <ImageLightboxModal
        item={
          lightboxItem
            ? {
                src: lightboxItem.assetPath,
                alt: lightboxItem.title,
                title: lightboxItem.title,
                category: lightboxItem.category,
                caption: sanitizeConfirmedText(lightboxItem.caption) || undefined,
              }
            : null
        }
        onClose={() => setLightboxItem(null)}
        onStep={stepLightbox}
        canNavigate={filteredImages.length > 1}
        counterLabel={
          selectedIndex >= 0 ? `${selectedIndex + 1} / ${filteredImages.length}` : undefined
        }
        closeLabel="Close image lightbox"
      />

      {/* Video Modal */}
      {activeVideo &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeVideo.title}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#050D1B]/85 p-3 sm:p-6 backdrop-blur-xs"
            onClick={() => setActiveVideo(null)}
          >
            <div
              onClick={(event) => event.stopPropagation()}
              className="flex max-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-[18px] border border-white/15 bg-white shadow-2xl dark:bg-[#0F213B]"
            >
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4 dark:border-white/10">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#C8202B] dark:text-[#D5A52B] truncate">
                    {activeVideo.category}
                  </p>
                  <h3 className="text-lg font-bold text-[#07152C] dark:text-white truncate">
                    {activeVideo.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveVideo(null)}
                  aria-label="Close video modal"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[#CBD5E1] text-[#07152C] hover:bg-[#F5F7FA] dark:border-white/20 dark:text-white dark:hover:bg-[#162B4D] cursor-pointer"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="overflow-y-auto p-5 sm:p-6 space-y-4">
                <div className="overflow-hidden rounded-[12px] bg-[#050D1B]">
                  <img
                    src={activeVideo.assetPath}
                    alt={activeVideo.title}
                    referrerPolicy="no-referrer"
                    className="block max-h-[55dvh] w-full object-contain"
                  />
                </div>
                {sanitizeConfirmedText(activeVideo.caption) && (
                  <p className="text-sm text-[#475569] dark:text-[#B4C4DC]">
                    {sanitizeConfirmedText(activeVideo.caption)}
                  </p>
                )}
                {safeVideoHref && (
                  <a
                    href={safeVideoHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-[10px] bg-[#07152C] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#162B4D] dark:bg-[#D5A52B] dark:text-[#07152C]"
                  >
                    <span>Open Video</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
