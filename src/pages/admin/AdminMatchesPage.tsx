import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ClipboardList, Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import type { AdminMatch, MatchRecordStatus } from '@/src/types/admin';
import { createManagedMedia, type ManagedMediaValue } from '@/src/types/media';
import { isVerifiedPublishedMatch, sanitizeVerifiedMatchField } from '@/src/utils/matches';
import {
  AdminConfirmDialog,
  AdminEmptyState,
  AdminModal,
  AdminPageHeader,
  AdminStatusBadge,
} from '@/src/components/admin/AdminPrimitives';
import { ImageManager } from '@/src/components/admin/ImageManager';
import { useAdminToast } from '@/src/components/admin/AdminToastContext';
import { MatchImageFrame } from '@/src/components/matches/MatchImageFrame';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Select } from '@/src/components/ui/Select';
import { Textarea } from '@/src/components/ui/Textarea';

type AdminMatchStatusFilter = 'All' | MatchRecordStatus;

const MATCH_STATUS_FILTERS: AdminMatchStatusFilter[] = [
  'All',
  'Upcoming',
  'Completed',
  'Postponed',
];

function parseMatchStatusParam(raw: string | null): AdminMatchStatusFilter {
  if (raw === 'Upcoming' || raw === 'Completed' || raw === 'Postponed') {
    return raw;
  }
  return 'All';
}

const MATCH_BADGE: Record<MatchRecordStatus, 'navy' | 'success' | 'warning'> = {
  Upcoming: 'navy',
  Completed: 'success',
  Postponed: 'warning',
};

export function AdminMatchesPage() {
  useDocumentTitle('Matches & Events Management');
  const { showToast } = useAdminToast();
  const { state, saveMatch, removeMatch } = useAcademyState();
  const [searchParams, setSearchParams] = useSearchParams();

  const [statusFilter, setStatusFilter] = useState<AdminMatchStatusFilter>(() =>
    parseMatchStatusParam(searchParams.get('status')),
  );

  useEffect(() => {
    setStatusFilter(parseMatchStatusParam(searchParams.get('status')));
  }, [searchParams]);

  function handleStatusFilterChange(next: AdminMatchStatusFilter) {
    setStatusFilter(next);
    const nextParams = new URLSearchParams(searchParams);
    if (next === 'All') {
      nextParams.delete('status');
    } else {
      nextParams.set('status', next);
    }
    setSearchParams(nextParams, { replace: true });
  }

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminMatch | null>(null);
  const [scorecardMatch, setScorecardMatch] = useState<AdminMatch | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminMatch | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [matchType, setMatchType] = useState<AdminMatch['matchType']>('Night Tape Ball Event');
  const [academyTeam, setAcademyTeam] = useState('SK Tape Ball Academy');
  const [opponentTeam, setOpponentTeam] = useState('');
  const [datePlaceholder, setDatePlaceholder] = useState('');
  const [locationPlaceholder, setLocationPlaceholder] = useState(state.siteSettings.locationText);
  const [status, setStatus] = useState<MatchRecordStatus>('Upcoming');
  const [published, setPublished] = useState(true);
  const [imageMedia, setImageMedia] = useState<ManagedMediaValue>(createManagedMedia(null));

  const [academyScore, setAcademyScore] = useState('');
  const [opponentScore, setOpponentScore] = useState('');
  const [resultSummary, setResultSummary] = useState('');

  const filteredMatches = useMemo(
    () =>
      state.matches.filter((m) => statusFilter === 'All' || m.status === statusFilter),
    [state.matches, statusFilter],
  );

  function openCreate() {
    setEditing(null);
    setTitle('');
    setMatchType('Night Tape Ball Event');
    setAcademyTeam('SK Tape Ball Academy');
    setOpponentTeam('');
    setDatePlaceholder('');
    setLocationPlaceholder(state.siteSettings.locationText);
    setStatus('Upcoming');
    setPublished(true);
    setImageMedia(createManagedMedia(null));
    setFormOpen(true);
  }

  function openEdit(m: AdminMatch) {
    setEditing(m);
    setTitle(m.title);
    setMatchType(m.matchType);
    setAcademyTeam(m.academyTeam);
    setOpponentTeam(m.opponentTeam);
    setDatePlaceholder(sanitizeVerifiedMatchField(m.datePlaceholder));
    setLocationPlaceholder(sanitizeVerifiedMatchField(m.locationPlaceholder));
    setStatus(m.status);
    setPublished(m.published !== false);
    setImageMedia(createManagedMedia(m.imagePath ?? null, m.imageTransform));
    setFormOpen(true);
  }

  function openScorecard(m: AdminMatch) {
    setScorecardMatch(m);
    setAcademyScore(sanitizeVerifiedMatchField(m.academyScore));
    setOpponentScore(sanitizeVerifiedMatchField(m.opponentScore));
    setResultSummary(sanitizeVerifiedMatchField(m.resultSummary));
  }

  async function handleSaveMatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedTitle = sanitizeVerifiedMatchField(title);
    const cleanedAcademy = sanitizeVerifiedMatchField(academyTeam);
    const cleanedOpponent = sanitizeVerifiedMatchField(opponentTeam);
    const cleanedDate = sanitizeVerifiedMatchField(datePlaceholder);
    const cleanedLocation = sanitizeVerifiedMatchField(locationPlaceholder);

    if (!cleanedTitle || !cleanedAcademy || !cleanedOpponent || !cleanedDate || !cleanedLocation) {
      showToast(
        'Verified Details Required',
        'Please enter confirmed title, teams, date, and venue before saving.',
        'warning',
      );
      return;
    }

    const imagePath = imageMedia.src?.trim() || undefined;
    const imageTransform = imagePath ? imageMedia.transform : undefined;

    setIsSaving(true);
    try {
      const payload: Omit<AdminMatch, 'id'> = {
        title: cleanedTitle,
        matchType,
        academyTeam: cleanedAcademy,
        opponentTeam: cleanedOpponent,
        datePlaceholder: cleanedDate,
        locationPlaceholder: cleanedLocation,
        status,
        academyScore: editing?.academyScore ?? '',
        opponentScore: editing?.opponentScore ?? '',
        resultSummary: editing?.resultSummary ?? '',
        imagePath,
        imageTransform,
        published,
      };

      const res = await saveMatch(payload, editing?.id);
      if (!res.ok) {
        showToast('Save Failed', res.error ?? 'Could not save match record.', 'warning');
        return;
      }

      showToast(
        editing ? 'Match Updated' : 'Match Created',
        res.localOnly
          ? `${cleanedTitle} saved locally (Local Preview Mode).`
          : editing
            ? `${cleanedTitle} saved to Supabase.`
            : `${cleanedTitle} added to Supabase schedule.`,
      );
      setFormOpen(false);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSaveScorecard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!scorecardMatch) return;
    const cleanedAcademyScore = sanitizeVerifiedMatchField(academyScore);
    const cleanedOpponentScore = sanitizeVerifiedMatchField(opponentScore);
    const cleanedSummary = sanitizeVerifiedMatchField(resultSummary);

    if (!cleanedAcademyScore && !cleanedOpponentScore && !cleanedSummary) {
      showToast('Result Required', 'Enter verified scores or a result summary.', 'warning');
      return;
    }

    setIsSaving(true);
    try {
      const { id: existingId, ...rest } = scorecardMatch;
      const res = await saveMatch(
        {
          ...rest,
          academyScore: cleanedAcademyScore,
          opponentScore: cleanedOpponentScore,
          resultSummary: cleanedSummary,
          status: 'Completed',
        },
        existingId,
      );
      if (!res.ok) {
        showToast('Save Failed', res.error ?? 'Could not update scorecard.', 'warning');
        return;
      }
      showToast(
        'Scorecard Saved',
        res.localOnly
          ? `${scorecardMatch.title} marked Completed locally (Local Preview Mode).`
          : `${scorecardMatch.title} scorecard saved to Supabase.`,
      );
      setScorecardMatch(null);
    } finally {
      setIsSaving(false);
    }
  }

  async function togglePublish(m: AdminMatch) {
    const nextPublished = m.published === false;
    const { id: existingId, ...rest } = m;
    const res = await saveMatch({ ...rest, published: nextPublished }, existingId);
    if (!res.ok) {
      showToast('Update Failed', res.error ?? 'Could not update match visibility.', 'warning');
      return;
    }
    showToast(
      nextPublished ? 'Match Published' : 'Match Hidden',
      res.localOnly
        ? `${m.title} visibility updated locally (Local Preview Mode).`
        : `${m.title} visibility saved to Supabase.`,
      'info',
    );
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Matches & Events Management"
        description="Publish verified academy leagues, tournaments, single-wicket competitions, team matches, and scorecards."
        actions={
          <Button type="button" variant="primary" size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create Match / Event</span>
          </Button>
        }
      />

      {state.matches.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {MATCH_STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => handleStatusFilterChange(st)}
              className={`rounded-[10px] border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === st
                  ? 'border-[#07152C] bg-[#07152C] text-white dark:border-[#D5A52B] dark:bg-[#D5A52B] dark:text-[#050D1B]'
                  : 'border-[#E2E8F0] bg-white text-[#07152C] hover:border-[#07152C]/40 dark:border-white/15 dark:bg-[#0F213B] dark:text-[#E2E8F0]'
              }`}
            >
              {st === 'All' ? 'All Matches' : st}
            </button>
          ))}
        </div>
      )}

      {state.matches.length === 0 ? (
        <Card padding="md">
          <AdminEmptyState
            title="No verified matches or results added yet"
            description="Add a match record once verified title, teams, date, and ground details are ready to publish."
            action={
              <Button type="button" variant="primary" size="sm" onClick={openCreate}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create First Match / Event</span>
              </Button>
            }
          />
        </Card>
      ) : filteredMatches.length === 0 ? (
        <Card padding="md">
          <AdminEmptyState
            title={`No ${statusFilter} matches found`}
            description="Adjust the status filter to view other scheduled or completed matches."
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleStatusFilterChange('All')}
              >
                Show All Matches
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:items-start">
          {filteredMatches.map((m) => {
            const academyScoreDisplay = sanitizeVerifiedMatchField(m.academyScore);
            const opponentScoreDisplay = sanitizeVerifiedMatchField(m.opponentScore);
            const summaryDisplay = sanitizeVerifiedMatchField(m.resultSummary);
            const isPubliclyVisible = isVerifiedPublishedMatch(m);

            return (
              <Card key={m.id} padding="md" className="space-y-4">
                <MatchImageFrame
                  src={m.imagePath}
                  alt={m.title}
                  transform={m.imageTransform}
                  emptyLabel="No match image added"
                  className="aspect-[16/9] w-full rounded-[10px]"
                />

                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#A3B4CC]">
                      {m.matchType}
                    </p>
                    <h2 className="text-base font-bold text-[#07152C] dark:text-white">{m.title}</h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 justify-end">
                    <AdminStatusBadge label={m.status} variant={MATCH_BADGE[m.status]} />
                    <AdminStatusBadge
                      label={isPubliclyVisible ? 'Published' : 'Hidden'}
                      variant={isPubliclyVisible ? 'success' : 'neutral'}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-[10px] border border-[#E2E8F0] bg-[#F5F7FA] p-3 text-xs dark:border-white/10 dark:bg-[#07152C]">
                  <div>
                    <p className="text-[#64748B] dark:text-[#A3B4CC]">{m.academyTeam}</p>
                    <p className="font-mono font-bold text-[#07152C] dark:text-[#D5A52B]">
                      {academyScoreDisplay || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748B] dark:text-[#A3B4CC]">{m.opponentTeam}</p>
                    <p className="font-mono font-bold text-[#07152C] dark:text-white">
                      {opponentScoreDisplay || '—'}
                    </p>
                  </div>
                </div>

                <div className="text-xs text-[#64748B] dark:text-[#A3B4CC] space-y-1">
                  <p>
                    <strong className="text-[#07152C] dark:text-white">Date &amp; Venue:</strong>{' '}
                    {m.datePlaceholder} · {m.locationPlaceholder}
                  </p>
                  {summaryDisplay && (
                    <p>
                      <strong className="text-[#07152C] dark:text-white">Summary:</strong>{' '}
                      {summaryDisplay}
                    </p>
                  )}
                  {m.published !== false && !isPubliclyVisible && (
                    <p className="font-medium text-[#B45309] dark:text-[#FBBF24]">
                      Add complete verified details (and scorecard if Completed) to show publicly.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap justify-end gap-2 border-t border-[#E2E8F0] pt-3 dark:border-white/10">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void togglePublish(m)}
                  >
                    {m.published !== false ? (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{m.published !== false ? 'Hide' : 'Publish'}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openScorecard(m)}
                  >
                    <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Scorecard</span>
                  </Button>
                  <Button type="button" variant="secondary" size="sm" onClick={() => openEdit(m)}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </Button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(m)}
                    aria-label={`Delete ${m.title}`}
                    className="inline-flex h-10 items-center justify-center rounded-[10px] border border-[#C8202B]/30 px-3 text-xs text-[#C8202B] hover:bg-[#C8202B]/10 dark:border-[#F87171]/35 dark:text-[#FCA5A5] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <AdminModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Match / Event' : 'Create Match / Event'}
        maxWidth="xl"
      >
        <form onSubmit={(e) => void handleSaveMatch(e)} className="space-y-4">
          <Input
            label="Match / Event Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Verified match or tournament title"
            required
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Event Type"
              value={matchType}
              onChange={(e) => setMatchType(e.target.value as AdminMatch['matchType'])}
              options={[
                { value: 'Night Tape Ball Event', label: 'League / Tournament' },
                { value: 'Inter-Batch Challenge', label: 'Single-Wicket Competition' },
                { value: 'Practice Match', label: 'Team Match' },
              ]}
            />
            <Select
              label="Match Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as MatchRecordStatus)}
              options={[
                { value: 'Upcoming', label: 'Upcoming' },
                { value: 'Completed', label: 'Completed' },
                { value: 'Postponed', label: 'Postponed' },
              ]}
            />
            <Input
              label="Academy Squad"
              value={academyTeam}
              onChange={(e) => setAcademyTeam(e.target.value)}
              required
            />
            <Input
              label="Opponent / Participating Side"
              value={opponentTeam}
              onChange={(e) => setOpponentTeam(e.target.value)}
              required
            />
            <Input
              label="Verified Date & Time"
              value={datePlaceholder}
              onChange={(e) => setDatePlaceholder(e.target.value)}
              placeholder="Confirmed date and start time"
              required
            />
            <Input
              label="Venue / Ground"
              value={locationPlaceholder}
              onChange={(e) => setLocationPlaceholder(e.target.value)}
              required
            />
          </div>

          <ImageManager
            label="Match / Event Image (Optional)"
            emptyPlaceholderLabel="No match image added"
            helperText="Upload to academy-media storage or apply an HTTPS image URL. Leave blank to display a neutral placeholder."
            value={imageMedia}
            onChange={setImageMedia}
            aspectRatio="16/9"
            storageFolder="matches"
            httpsOnly
          />

          <label className="inline-flex items-center gap-2.5 text-sm text-[#07152C] dark:text-[#E2E8F0] cursor-pointer">
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
              className="h-4 w-4 accent-[#D5A52B]"
            />
            <span>Publish on website once details are verified</span>
          </label>

          <div className="flex justify-end gap-3 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
            <Button type="button" variant="outline" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
              {isSaving ? 'Saving...' : editing ? 'Save Match' : 'Create Match'}
            </Button>
          </div>
        </form>
      </AdminModal>

      <AdminModal
        open={Boolean(scorecardMatch)}
        onClose={() => setScorecardMatch(null)}
        title={`Scorecard — ${scorecardMatch?.title ?? ''}`}
        maxWidth="md"
      >
        {scorecardMatch && (
          <form onSubmit={(e) => void handleSaveScorecard(e)} className="space-y-4">
            <Input
              label={`${scorecardMatch.academyTeam} Score`}
              value={academyScore}
              onChange={(e) => setAcademyScore(e.target.value)}
              placeholder="Confirmed academy score"
              required
            />
            <Input
              label={`${scorecardMatch.opponentTeam} Score`}
              value={opponentScore}
              onChange={(e) => setOpponentScore(e.target.value)}
              placeholder="Confirmed opponent score"
              required
            />
            <Textarea
              label="Match Result Summary"
              value={resultSummary}
              onChange={(e) => setResultSummary(e.target.value)}
              required
            />
            <div className="flex justify-end gap-3 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setScorecardMatch(null)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
                {isSaving ? 'Saving...' : 'Save Scorecard'}
              </Button>
            </div>
          </form>
        )}
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return true;
          const target = deleteTarget;
          const res = await removeMatch(target.id);
          if (!res.ok) {
            showToast('Delete Failed', res.error ?? 'Could not remove match.', 'warning');
            return false;
          }
          showToast(
            'Match Deleted',
            res.localOnly
              ? `${target.title} removed locally (Local Preview Mode).`
              : `${target.title} removed from Supabase.`,
            'warning',
          );
          return true;
        }}
        title="Delete Match / Event"
        message={`Remove "${deleteTarget?.title ?? ''}" from matches and events?`}
        confirmLabel="Delete Match"
        tone="danger"
      />
    </div>
  );
}
