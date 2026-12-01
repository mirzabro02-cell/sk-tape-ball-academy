import { ArrowRight, UserRound } from 'lucide-react';
import type { AdminCoach } from '@/src/types/admin';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { MediaImage } from '@/src/components/ui/MediaImage';

export interface CoachCardProps {
  coach: AdminCoach;
  showSpecialties?: boolean;
}

export function CoachCard({ coach, showSpecialties = false }: CoachCardProps) {
  const coachRouteSlug = coach.slug || coach.id;

  return (
    <Card interactive padding="sm" className="h-full overflow-hidden flex flex-col">
      {coach.imageSrc ? (
        <div className="aspect-[16/9] w-full overflow-hidden rounded-[12px] border border-[#E2E8F0] bg-[#07152C] dark:border-white/10">
          <MediaImage
            src={coach.imageSrc}
            alt={coach.fullName}
            transform={coach.imageTransform}
            fallbackLabel={coach.fullName}
            className="h-full w-full"
          />
        </div>
      ) : (
        <div className="aspect-[16/9] w-full rounded-[12px] border border-[#E2E8F0] bg-[#07152C] dark:border-white/10 flex flex-col items-center justify-center gap-2 text-center p-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#D5A52B]/40 bg-[#050D1B] text-[#D5A52B] text-sm font-bold">
            {coach.avatarLabel || <UserRound className="h-7 w-7" aria-hidden="true" />}
          </div>
          <span className="text-xs font-medium tracking-wide text-white/80">
            {coach.roleTitle}
          </span>
        </div>
      )}

      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#C8202B] dark:text-[#D5A52B]">
            <span className="line-clamp-1">{coach.roleTitle}</span>
          </p>
          <h3 className="line-clamp-1 text-base font-bold text-[#07152C] dark:text-white sm:text-lg">
            {coach.fullName}
          </h3>
          {coach.experienceLabel && (
            <p className="text-xs font-medium text-[#64748B] dark:text-[#7F95B8]">
              <span className="line-clamp-1">{coach.experienceLabel}</span>
            </p>
          )}
          {coach.bio && (
            <p className="line-clamp-2 pt-0.5 text-sm leading-relaxed text-[#475569] dark:text-[#B4C4DC]">
              {coach.bio}
            </p>
          )}
          {showSpecialties && coach.specialties.length > 0 && (
            <p className="line-clamp-1 pt-0.5 text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
              {coach.specialties.join(' · ')}
            </p>
          )}
        </div>

        <div className="border-t border-[#E2E8F0] pt-3 dark:border-white/10">
          <Button to={`/coaches/${coachRouteSlug}`} variant="outline" size="sm" fullWidth>
            <span>View Profile</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </Card>
  );
}
