import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Search,
  XCircle,
} from 'lucide-react';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import type { AdminApplication, AdmissionDecisionStatus } from '@/src/types/admin';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import {
  isValidCnic,
  isValidTrackingCode,
  normalizeCnic,
  normalizeTrackingCode,
} from '@/src/utils/validation';
import { AccountPageShell } from '@/src/components/account/AccountPageShell';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { cn } from '@/src/utils/cn';

interface LookupErrors {
  cnic?: string;
  trackingCode?: string;
}

const STATUS_BADGE_STYLES: Record<
  AdmissionDecisionStatus,
  { badgeClass: string; Icon: typeof Clock; summary: string }
> = {
  Pending: {
    badgeClass:
      'border-[#D5A52B]/50 bg-[#D5A52B]/15 text-[#07152C] dark:text-[#D5A52B]',
    Icon: Clock,
    summary: 'Current application status: Pending review.',
  },
  Approved: {
    badgeClass: 'border-[#D5A52B] bg-[#07152C] text-[#D5A52B]',
    Icon: CheckCircle2,
    summary: 'Current application status: Approved.',
  },
  Rejected: {
    badgeClass:
      'border-[#C8202B]/40 bg-[#C8202B]/10 text-[#C8202B] dark:text-[#FCA5A5]',
    Icon: XCircle,
    summary: 'Current application status: Rejected.',
  },
};

export function ApplicationStatusPage() {
  useDocumentTitle('Application Status Tracker');
  const { lookupApplication } = useAcademyState();

  const [cnic, setCnic] = useState('');
  const [trackingCode, setTrackingCode] = useState('');
  const [errors, setErrors] = useState<LookupErrors>({});
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [matchedApplication, setMatchedApplication] = useState<AdminApplication | null>(null);
  const [searchedEmpty, setSearchedEmpty] = useState(false);

  function validateLookup(): LookupErrors {
    const nextErrors: LookupErrors = {};
    if (!cnic.trim()) {
      nextErrors.cnic = 'Please enter the 13-digit CNIC used on your application.';
    } else if (!isValidCnic(cnic)) {
      nextErrors.cnic = 'Enter a valid 13-digit CNIC (e.g., 35202-1234567-1 or 3520212345671).';
    }

    if (!trackingCode.trim()) {
      nextErrors.trackingCode = 'Please enter your 4-character tracking code (e.g., A7K3).';
    } else if (!isValidTrackingCode(trackingCode)) {
      nextErrors.trackingCode =
        'Tracking code must match the 4-character format Letter-Digit-Letter-Digit (e.g., A7K3).';
    }
    return nextErrors;
  }

  async function handleLookupSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMatchedApplication(null);
    setSearchedEmpty(false);
    setLookupError(null);

    const nextErrors = validateLookup();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setIsSearching(true);
    try {
      const res = await lookupApplication(
        normalizeCnic(cnic),
        normalizeTrackingCode(trackingCode),
      );
      if (!res.ok) {
        setLookupError(res.error ?? 'Unable to verify application status right now.');
        return;
      }
      if (res.data) {
        setMatchedApplication(res.data);
      } else {
        setSearchedEmpty(true);
      }
    } finally {
      setIsSearching(false);
    }
  }

  const statusMeta = matchedApplication ? STATUS_BADGE_STYLES[matchedApplication.status] : null;
  const StatusIcon = statusMeta?.Icon ?? Clock;

  return (
    <AccountPageShell
      pageKey="application-status"
      kicker="Application Tracking"
      title="Track Admission Application"
      description="Enter your CNIC and 4-character private tracking code to check your current admission status."
      maxWidth="xl"
    >
      <Card padding="lg" className="space-y-6">
        <form onSubmit={handleLookupSubmit} noValidate className="space-y-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Input
              label="CNIC Number (Own CNIC or Parent/Guardian CNIC)"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={15}
              placeholder="35202-1234567-1"
              helperText="Enter the 13-digit CNIC used on the application (applicant’s own or parent/guardian)."
              value={cnic}
              onChange={(e) => {
                setCnic(e.target.value);
                setLookupError(null);
                if (errors.cnic) {
                  setErrors((prev) => ({ ...prev, cnic: undefined }));
                }
              }}
              error={errors.cnic}
              required
            />

            <Input
              label="4-Character Tracking Code"
              type="text"
              autoComplete="off"
              maxLength={4}
              placeholder="A7K3"
              className="font-mono uppercase tracking-[0.2em]"
              value={trackingCode}
              onChange={(e) => {
                setTrackingCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4));
                setLookupError(null);
                if (errors.trackingCode) {
                  setErrors((prev) => ({ ...prev, trackingCode: undefined }));
                }
              }}
              error={errors.trackingCode}
              required
            />
          </div>

          {lookupError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[10px] border border-[#C8202B]/30 bg-[#C8202B]/10 px-4 py-3 text-sm text-[#C8202B] dark:text-[#FCA5A5]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{lookupError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button type="submit" variant="primary" size="lg" className="gap-2" disabled={isSearching}>
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>{isSearching ? 'Checking Status...' : 'Track Application'}</span>
            </Button>

            <Link
              to="/register"
              className="text-sm font-semibold text-[#07152C] underline-offset-4 hover:text-[#C8202B] hover:underline dark:text-[#D5A52B] dark:hover:text-white"
            >
              Submit New Registration
            </Link>
          </div>
        </form>
      </Card>

      {searchedEmpty && (
        <Card tone="muted" padding="lg" className="space-y-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#C8202B]" aria-hidden="true" />
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-[#07152C] dark:text-white">
                Unable to Match Application
              </h2>
              <p className="text-sm leading-relaxed text-[#475569] dark:text-[#B4C4DC]">
                No application matched the CNIC and tracking code provided. Please verify both
                details and try again, or contact SK Tape Ball Academy admissions for assistance.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 pt-1">
            <Button to="/register" variant="primary" size="sm">
              Register New Application
            </Button>
            <Button to="/contact" variant="outline" size="sm">
              Contact Admissions
            </Button>
          </div>
        </Card>
      )}

      {matchedApplication && statusMeta && (
        <Card padding="lg" className="space-y-6">
          <div className="space-y-4 rounded-[14px] border border-[#E2E8F0] bg-[#F5F7FA] p-5 dark:border-white/10 dark:bg-[#07152C]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#7F95B8]">
                  Application Status
                </p>
                <p className="text-sm font-semibold text-[#07152C] dark:text-white">
                  Submitted on {matchedApplication.submittedLabel}
                </p>
              </div>

              <span
                className={cn(
                  'inline-flex items-center gap-2 rounded-[10px] border px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider',
                  statusMeta.badgeClass,
                )}
              >
                <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{matchedApplication.status}</span>
              </span>
            </div>

            <p className="border-t border-[#E2E8F0] pt-4 text-sm text-[#475569] dark:border-white/10 dark:text-[#B4C4DC]">
              {statusMeta.summary}
            </p>
          </div>
        </Card>
      )}
    </AccountPageShell>
  );
}
