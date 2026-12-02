import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Expand, ExternalLink, Image as ImageIcon, Play, Volume2, VolumeX, X } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import type { AdminMediaItem } from '@/src/types/admin';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { useScrollLock } from '@/src/hooks/useScrollLock';
import { cn } from '@/src/utils/cn';
import {
  getGalleryImageAssets,
  getGalleryVideoAssets,
  isApprovedGalleryMedia,
  isDirectPlayableVideoUrl,
} from '@/src/utils/gallery';
import { sanitizeConfirmedText, sanitizeExternalUrl } from '@/src/utils/validation';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { RevealSection } from '@/src/components/motion/MotionPrimitives';
import { ImageLightboxModal } from '@/src/components/ui/ImageLightboxModal';
import { buildMediaTransformStyle, MediaImage } from '@/src/components/ui/MediaImage';

interface GalleryPhoto {
  key: string;
  item: AdminMediaItem;
  src: string;
  transform?: AdminMediaItem['imageTransform'];
}

interface GalleryVideo {
  key: string;
  item: AdminMediaItem;
  src: string;
}

export function GalleryPage() {
  useDocumentTitle('Gallery');
  const { state } = useAcademyState();
  const { siteSettings } = state;
  const prefersReduced = useReducedMotion();

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [lightboxPhoto, setLightboxPhoto] = useState<GalleryPhoto | null>(null);
  const [activeVideo, setActiveVideo] = useState<GalleryVideo | null>(null);
  const [videoMuted, setVideoMuted] = useState(true);
  const [heroBgError, setHeroBgError] = useState(false);

  const galleryHeroBg = siteSettings.pageHeroBackgrounds?.gallery;
  const galleryHeroBgSrc = galleryHeroBg?.src?.trim() || null;

  useEffect(() => {
    setHeroBgError(false);
  }, [galleryHeroBgSrc]);

  const hasHeroBg = Boolean(galleryHeroBgSrc) && !heroBgError;
  const academyName = sanitizeConfirmedText(siteSettings.academyName) || 'SK Tape Ball Academy';

  const approvedMedia = useMemo(() => state.gallery.filter(isApprovedGalleryMedia), [state.gallery]);
  const publishedImages = useMemo<GalleryPhoto[]>(
    () =>
      approvedMedia.flatMap((item) =>
        getGalleryImageAssets(item).map((asset) => ({
          key: `${item.id}:${asset.id}`,
          item,
          src: asset.url,
          transform: asset.url === item.assetPath ? item.imageTransform : undefined,
        })),
      ),
    [approvedMedia],
  );
  const publishedVideos = useMemo<GalleryVideo[]>(
    () =>
      approvedMedia.flatMap((item) =>
        getGalleryVideoAssets(item).map((asset) => ({
          key: `${item.id}:${asset.id}`,
          item,
          src: asset.url,
        })),
      ),
    [approvedMedia],
  );
  const hasAnyApprovedMedia = publishedImages.length > 0 || publishedVideos.length > 0;

  const activePhotoCategories = useMemo(() => {
    const categoriesWithMedia = Array.from(
      new Set(publishedImages.map((photo) => photo.item.category.trim()).filter(Boolean)),
    );
    return categoriesWithMedia.length > 0 ? ['All', ...categoriesWithMedia] : [];
  }, [publishedImages]);

  useEffect(() => {
    if (selectedCategory !== 'All' && !activePhotoCategories.includes(selectedCategory)) {
      setSelectedCategory('All');
    }
  }, [selectedCategory, activePhotoCategories]);

  const filteredImages =
    selectedCategory === 'All'
      ? publishedImages
      : publishedImages.filter((photo) => photo.item.category === selectedCategory);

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
      if (!lightboxPhoto || filteredImages.length <= 1) return;
      const currentIndex = filteredImages.findIndex((photo) => photo.key === lightboxPhoto.key);
      if (currentIndex === -1) return;
      const nextIndex = (currentIndex + direction + filteredImages.length) % filteredImages.length;
      setLightboxPhoto(filteredImages[nextIndex]);
    },
    [lightboxPhoto, filteredImages],
  );

  const selectedIndex = lightboxPhoto
    ? filteredImages.findIndex((photo) => photo.key === lightboxPhoto.key)
    : -1;

  const safeVideoHref = activeVideo
    ? sanitizeExternalUrl(activeVideo.src)
    : null;

  const leadWidePhoto = filteredImages.length >= 2 ? filteredImages[0] : null;
  const leadCompanionPhoto = filteredImages.length >= 2 ? filteredImages[1] : null;
  const gridPhotos = filteredImages.length >= 2 ? filteredImages.slice(2) : filteredImages;

  return (
    <div>
      {/* Full-Bleed Edge-to-Edge Hero Directly Beneath Navigation (Aligned to Home Hero) */}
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

        <PageContainer className="relative z-10 flex min-h-[300px] sm:min-h-[360px] lg:min-h-[400px] items-center py-10 sm:py-14">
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
              <span className="text-[#D5A83C] font-semibold">Gallery</span>
            </nav>

            <h1
              id="gallery-hero-heading"
              className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-extrabold uppercase leading-[0.95] tracking-tight text-white [text-wrap:balance] drop-shadow-[0_2px_14px_rgba(5,13,27,0.65)]"
            >
              Gallery
            </h1>

            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-[2px] w-7 bg-[#D5A83C]" />
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D5A83C]">
                {academyName}
              </span>
            </div>

            <p className="max-w-lg text-sm sm:text-base lg:text-[17px] leading-relaxed text-[#E2E8F0] drop-shadow-[0_1px_8px_rgba(5,13,27,0.6)]">
              Approved photographs and video highlights published by {academyName}.
            </p>
          </motion.div>
        </PageContainer>
      </section>

      <PageContainer className="mt-10 sm:mt-14 space-y-12 sm:space-y-16">
        {!hasAnyApprovedMedia ? (
          <section aria-labelledby="gallery-empty-heading">
            <div className="rounded-[18px] border border-[#E2E8F0] bg-white px-6 py-9 sm:px-10 sm:py-11 shadow-[var(--shadow-card)] dark:border-white/12 dark:bg-gradient-to-b dark:from-[#102342] dark:to-[#09172E]">
              <div className="mx-auto flex max-w-md flex-col items-center text-center space-y-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-[#D5A83C]/45 bg-[#07152C] text-[#D5A83C]">
                  <ImageIcon className="h-5 w-5" aria-hidden="true" />
                </div>

                <div className="space-y-1.5">
                  <h2
                    id="gallery-empty-heading"
                    className="text-lg sm:text-xl font-bold tracking-tight text-[#07152C] dark:text-white"
                  >
                    No Approved Media Published Yet
                  </h2>
                  <p className="text-sm leading-relaxed text-[#475569] dark:text-[#C8D5E8]">
                    Real photographs and videos will appear here once uploaded and published by
                    academy administration.
                  </p>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <>
            {publishedImages.length > 0 && (
              <RevealSection>
                <section aria-labelledby="image-gallery-heading" className="space-y-8">
                  {/* Reference-Aligned Header + Category Filter Bar */}
                  <div className="flex flex-col gap-5 border-b border-[#E2E8F0] pb-6 lg:flex-row lg:items-end lg:justify-between dark:border-white/10">
                    <div className="space-y-2">
                      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C8202B] dark:text-[#D5A83C]">
                        Photo Collection
                      </p>
                      <h2
                        id="image-gallery-heading"
                        className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#07152C] dark:text-white"
                      >
                        Academy Photographs
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4">
                      {activePhotoCategories.length > 1 && (
                        <div
                          role="tablist"
                          aria-label="Filter gallery photos by category"
                          className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white p-1 w-fit dark:border-white/15 dark:bg-[#0B1B36]"
                        >
                          {activePhotoCategories.map((category) => {
                            const active = selectedCategory === category;
                            return (
                              <button
                                key={category}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => setSelectedCategory(category)}
                                className={cn(
                                  'rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5A83C]',
                                  active
                                    ? 'bg-[#D5A83C] text-[#050D1B] shadow-xs'
                                    : 'text-[#475569] hover:text-[#07152C] dark:text-[#B8C7DF] dark:hover:text-white',
                                )}
                              >
                                {category}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#64748B] dark:text-[#9EB2CE] tabular-nums">
                        {filteredImages.length} {filteredImages.length === 1 ? 'Photo' : 'Photos'}
                      </p>
                    </div>
                  </div>

                  {/* Modular Editorial Photo Grid */}
                  <div className="space-y-8">
                    {leadWidePhoto && leadCompanionPhoto && (
                      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-stretch">
                        {/* Featured Wide 16:9 Frame (7 cols) */}
                        <GalleryPhotoCard
                          item={leadWidePhoto.item}
                          src={leadWidePhoto.src}
                          transform={leadWidePhoto.transform}
                          onOpen={() => setLightboxPhoto(leadWidePhoto)}
                          aspectClass="aspect-video"
                          className="lg:col-span-7"
                        />

                        {/* Complementary Companion Frame (5 cols) */}
                        <GalleryPhotoCard
                          item={leadCompanionPhoto.item}
                          src={leadCompanionPhoto.src}
                          transform={leadCompanionPhoto.transform}
                          onOpen={() => setLightboxPhoto(leadCompanionPhoto)}
                          aspectClass="aspect-[4/3] lg:aspect-auto lg:flex-1 lg:min-h-[260px]"
                          className="lg:col-span-5"
                        />
                      </div>
                    )}

                    {gridPhotos.length > 0 && (
                      <div
                        className={cn(
                          'grid gap-7',
                          filteredImages.length === 1
                            ? 'grid-cols-1 max-w-3xl'
                            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
                        )}
                      >
                        {gridPhotos.map((photo) => (
                          <GalleryPhotoCard
                            key={photo.key}
                            item={photo.item}
                            src={photo.src}
                            transform={photo.transform}
                            onOpen={() => setLightboxPhoto(photo)}
                            aspectClass={filteredImages.length === 1 ? 'aspect-video' : 'aspect-[4/3]'}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              </RevealSection>
            )}

            {publishedVideos.length > 0 && (
              <RevealSection>
                <section aria-labelledby="video-gallery-heading" className="space-y-8">
                  <div className="flex flex-col gap-3 border-b border-[#E2E8F0] pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-white/10">
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C8202B] dark:text-[#D5A83C]">
                        Video Highlights
                      </p>
                      <h2
                        id="video-gallery-heading"
                        className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#07152C] dark:text-white"
                      >
                        Academy Videos
                      </h2>
                    </div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#64748B] dark:text-[#9EB2CE] tabular-nums">
                      {publishedVideos.length} {publishedVideos.length === 1 ? 'Video' : 'Videos'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
                    {publishedVideos.map((video) => {
                      const item = video.item;
                      const cleanCaption = sanitizeConfirmedText(item.caption);
                      return (
                        <article
                          key={video.key}
                          className="group flex flex-col overflow-hidden rounded-[16px] border border-[#E2E8F0] bg-white shadow-[var(--shadow-card)] transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[#D5A83C] dark:border-white/12 dark:bg-[#0F213B] dark:shadow-none"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setVideoMuted(true);
                              setActiveVideo(video);
                            }}
                            onMouseEnter={(event) => {
                              const preview = event.currentTarget.querySelector('video');
                              if (preview) {
                                preview.muted = true;
                                void preview.play().catch(() => undefined);
                              }
                            }}
                            onMouseLeave={(event) => {
                              const preview = event.currentTarget.querySelector('video');
                              if (preview) {
                                preview.pause();
                                preview.currentTime = 0;
                              }
                            }}
                            aria-label={`Preview and play ${item.title}`}
                            className="relative aspect-[16/10] w-full overflow-hidden border-b border-[#E2E8F0] bg-[#050D1B] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5A83C] dark:border-white/10"
                          >
                            {isDirectPlayableVideoUrl(video.src) ? (
                              <video
                                src={video.src}
                                poster={item.assetPath}
                                muted
                                loop
                                playsInline
                                preload="none"
                                aria-label={`${item.title} muted preview`}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <MediaImage
                                src={item.assetPath}
                                alt={item.title}
                                transform={item.imageTransform}
                                fallbackLabel={item.title}
                                className="h-full w-full"
                              />
                            )}
                            <div className="absolute inset-0 flex items-center justify-center bg-[#050D1B]/35 transition-colors group-hover:bg-[#050D1B]/20">
                              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#D5A83C] text-[#050D1B] shadow-lg transition-transform duration-150 group-hover:scale-105">
                                <Play className="h-5 w-5 fill-current ml-0.5" aria-hidden="true" />
                              </span>
                            </div>
                          </button>

                          <div className="p-5 space-y-1.5">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#C8202B] dark:text-[#D5A83C]">
                              {item.category}
                            </p>
                            <h3 className="text-base font-bold text-[#07152C] dark:text-white">
                              {item.title}
                            </h3>
                            {cleanCaption && (
                              <p className="text-xs leading-relaxed text-[#475569] dark:text-[#B4C4DC]">
                                {cleanCaption}
                              </p>
                            )}
                            <p className="text-[11px] font-medium text-[#64748B] dark:text-[#A3B4CC]">
                              Hover to preview muted · Click to play
                            </p>
                          </div>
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

      {/* Full Uncropped Image Lightbox */}
      <ImageLightboxModal
        item={
          lightboxPhoto
            ? {
                src: lightboxPhoto.src,
                alt: lightboxPhoto.item.title,
                title: lightboxPhoto.item.title,
                category: lightboxPhoto.item.category,
                caption: sanitizeConfirmedText(lightboxPhoto.item.caption) || undefined,
              }
            : null
        }
        onClose={() => setLightboxPhoto(null)}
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
            aria-label={activeVideo.item.title}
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
                    {activeVideo.item.category}
                  </p>
                  <h3 className="text-lg font-bold text-[#07152C] dark:text-white truncate">
                    {activeVideo.item.title}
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
                  {isDirectPlayableVideoUrl(activeVideo.src) ? (
                    <video
                      key={activeVideo.key}
                      src={activeVideo.src}
                      poster={activeVideo.item.assetPath}
                      autoPlay
                      muted={videoMuted}
                      controls
                      playsInline
                      className="block max-h-[55dvh] w-full"
                    />
                  ) : (
                    <img
                      src={activeVideo.item.assetPath}
                      alt={activeVideo.item.title}
                      referrerPolicy="no-referrer"
                      className="block max-h-[55dvh] w-full object-contain"
                    />
                  )}
                </div>
                {isDirectPlayableVideoUrl(activeVideo.src) && (
                  <button
                    type="button"
                    aria-pressed={!videoMuted}
                    onClick={() => setVideoMuted((muted) => !muted)}
                    className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-[#CBD5E1] px-4 py-2 text-sm font-semibold text-[#07152C] hover:bg-[#F5F7FA] dark:border-white/20 dark:text-white dark:hover:bg-white/5"
                  >
                    {videoMuted ? (
                      <VolumeX className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                    )}
                    {videoMuted ? 'Turn sound on' : 'Turn sound off'}
                  </button>
                )}
                {sanitizeConfirmedText(activeVideo.item.caption) && (
                  <p className="text-sm text-[#475569] dark:text-[#B4C4DC]">
                    {sanitizeConfirmedText(activeVideo.item.caption)}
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

interface GalleryPhotoCardProps {
  item: AdminMediaItem;
  src: string;
  transform?: AdminMediaItem['imageTransform'];
  onOpen: () => void;
  aspectClass: string;
  className?: string;
}

function GalleryPhotoCard({ item, src, transform, onOpen, aspectClass, className }: GalleryPhotoCardProps) {
  const cleanCaption = sanitizeConfirmedText(item.caption);

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'group flex flex-col overflow-hidden rounded-[16px] border border-[#E2E8F0] bg-white text-left shadow-[var(--shadow-card)] transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[#D5A83C] hover:shadow-[0_16px_34px_-16px_rgba(213,168,60,0.35)] dark:border-white/12 dark:bg-[#0F213B] dark:shadow-none dark:hover:border-[#D5A83C]/80 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5A83C] motion-reduce:transition-none motion-reduce:hover:translate-y-0',
        className,
      )}
    >
      <div
        className={cn(
          'relative w-full overflow-hidden border-b border-[#E2E8F0] bg-[#07152C] dark:border-white/10',
          aspectClass,
        )}
      >
        <MediaImage
          src={src}
          alt={item.title}
          transform={transform}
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
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C8202B] dark:text-[#D5A83C]">
          {item.category}
        </p>
        <h3 className="text-base font-bold leading-snug text-[#07152C] dark:text-white">
          {item.title}
        </h3>
        {cleanCaption && (
          <p className="text-xs leading-relaxed text-[#475569] dark:text-[#B4C4DC]">
            {cleanCaption}
          </p>
        )}
      </div>
    </button>
  );
}
