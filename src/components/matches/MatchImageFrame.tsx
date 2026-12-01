import { useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import type { ImageTransformConfig } from '@/src/types/media';
import { cn } from '@/src/utils/cn';
import { sanitizeMatchImageSrc } from '@/src/utils/matches';
import { buildMediaTransformStyle } from '@/src/components/ui/MediaImage';

export interface MatchImageFrameProps {
  src?: string | null;
  alt: string;
  transform?: Partial<ImageTransformConfig> | null;
  emptyLabel?: string;
  compact?: boolean;
  className?: string;
}

export function MatchImageFrame({
  src,
  alt,
  transform,
  emptyLabel = 'No match image',
  compact = false,
  className,
}: MatchImageFrameProps) {
  const safeSrc = sanitizeMatchImageSrc(src);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [safeSrc]);

  if (!safeSrc || hasError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          'flex flex-col items-center justify-center gap-1.5 border border-dashed border-[#CBD5E1] bg-[#F5F7FA] text-center text-[#64748B] dark:border-white/15 dark:bg-[#07152C] dark:text-[#8499B8]',
          compact ? 'p-2' : 'p-4',
          className,
        )}
      >
        <ImageIcon className={compact ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />
        {!compact && <span className="text-[11px] font-medium">{emptyLabel}</span>}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'overflow-hidden border border-[#E2E8F0] bg-[#F5F7FA] dark:border-white/12 dark:bg-[#07152C]',
        className,
      )}
    >
      <img
        src={safeSrc}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        style={buildMediaTransformStyle(transform)}
        className="h-full w-full transition-transform duration-150 ease-out"
      />
    </div>
  );
}
