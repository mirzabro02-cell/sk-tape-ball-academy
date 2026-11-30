import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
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
import { isValidPhoneNumber } from '@/src/utils/validation';
import { AccountPageShell } from '@/src/components/account/AccountPageShell';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { cn } from '@/src/utils/cn';

interface LookupErrors {
  reference?: string;
  contactPhone?: string;
}

const STATUS_BADGE_STYLES: Record<
  AdmissionDecisionStatus,
  { badgeClass: string; Icon: typeof Clock; summary: string }
> = {
  Pending: {
    badgeClass:
      'border-[#D5A52B]/50 bg-[#D5A52B]/15 text-[#07152C] dark:text-[#D5A52B]',
    Icon: Clock,
    summary: 'Your application has been logged and is awaiting initial staff review.',
  },
  'Under Review': {
    badgeClass:
      'border-[#07152C]/25 bg-[#07152C] text-white dark:border-white/15 dark:bg-[#162B4D]',
    Icon: Search,
    summary: 'Admissions staff are reviewing player background and batch availability.',
  },
  Approved: {
    badgeClass: 'border-[#D5A52B] bg-[#07152C] text-[#D5A52B]',
    Icon: CheckCircle2,
    summary:
      'Your application has been approved. Please follow onboarding guidance from academy staff.',
  },
  Rejected: {
    badgeClass:
      'border-[#C8202B]/40 bg-[#C8202B]/10 text-[#C8202B] dark:text-[#FCA5A5]',
    Icon: XCircle,
    summary:
      'This application was not approved for the requested intake. Contact our desk for details.',
  },
  'More Information Required': {
    badgeClass:
      'border-[#C8202B]/40 bg-[#F5F7FA] text-[#C8202B] dark:bg-[#0F213B] dark:text-[#FCA5A5]',
    Icon: AlertCircle,
    summary:
      'Additional details are needed before completing review. Please contact academy admissions.',
  },
};

export function ApplicationStatusPage() {
  useDocumentTitle('Application Status Tracker');
  const { lookupApplication } = useAcademyState();
  const [searchParams] = useSearchParams();

  const [reference, setReference] = useState(() => (searchParams.get('ref') ?? '').trim());
  const [contactPhone, setContactPhone] = useState('');
  const [errors, setErrors] = useState<LookupErrors>({});
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [matchedApplication, setMatchedApplication] = useState<AdminApplication | null>(null);
  const [searchedEmpty, setSearchedEmpty] = useState(false);

  function validateLookup(): LookupErrors {
    const nextErrors: LookupErrors = {};
    if (!reference.trim() || reference.trim().length < 4) {
      nextErrors.reference = 'Please enter your application reference ID (e.g., ADM-26-01001).';
    }
    if (!contactPhone.trim()) {
      nextErrors.contactPhone =
        'Enter the phone or WhatsApp number used during registration to verify your lookup.';
    } else if (!isValidPhoneNumber(contactPhone)) {
      nextErrors.contactPhone = 'Enter a valid phone number (7–15 digits).';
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
      const targetDigits = contactPhone.replace(/\D/g, '');
      const res = await lookupApplication(reference.trim(), targetDigits);
      if (!res.ok) {
        setLookupError(res.error ?? 'Unable to look up application status.');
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
      description="Enter your persisted application reference ID and the phone or WhatsApp number submitted on your form to check your current admission review status."
      maxWidth="xl"
    >
      <Card padding="lg" className="space-y-6">
        <form onSubmit={handleLookupSubmit} noValidate className="space-y-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Input
              label="Application Reference"
              placeholder="e.g., ADM-26-01001"
              value={reference}
              onChange={(e) => {
                setReference(e.target.value);
                setLookupError(null);
                if (errors.reference) {
                  setErrors((prev) => ({ ...prev, reference: undefined }));
                }
              }}
              error={errors.reference}
              required
            />

            <Input
              label="Contact Number (Verification Required)"
              type="tel"
              placeholder="03XX XXXXXXX"
              value={contactPhone}
              onChange={(e) => {
                setContactPhone(e.target.value);
                setLookupError(null);
                if (errors.contactPhone) {
                  setErrors((prev) => ({ ...prev, contactPhone: undefined }));
                }
              }}
              error={errors.contactPhone}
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
                No Matching Application Found
              </h2>
              <p className="text-sm leading-relaxed text-[#475569] dark:text-[#B4C4DC]">
                We could not find an application matching reference{' '}
                <strong className="text-[#07152C] dark:text-white">{reference.trim()}</strong> and
                the entered contact number. Double-check both the reference ID and the phone or
                WhatsApp number used during registration, or contact SK Tape Ball Academy for
                assistance.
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
          <div className="rounded-[14px] border border-[#E2E8F0] bg-[#F5F7FA] p-5 space-y-4 dark:border-white/10 dark:bg-[#07152C]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#7F95B8]">
                  Reference ID
                </p>
                <p className="font-mono text-sm font-bold text-[#07152C] dark:text-white">
                  {matchedApplication.referencePlaceholder}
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

            <div className="grid grid-cols-1 gap-3 border-t border-[#E2E8F0] pt-4 text-sm sm:grid-cols-3 dark:border-white/10">
              <div>
                <p className="text-xs text-[#64748B] dark:text-[#7F95B8]">Applicant</p>
                <p className="font-semibold text-[#07152C] dark:text-white">
                  {matchedApplication.applicantName}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B] dark:text-[#7F95B8]">Program</p>
                <p className="font-semibold text-[#07152C] dark:text-white">
                  {matchedApplication.requestedProgram}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B] dark:text-[#7F95B8]">Submitted</p>
                <p className="font-semibold text-[#07152C] dark:text-white">
                  {matchedApplication.submittedLabel}
                </p>
              </div>
            </div>

            <p className="text-sm text-[#475569] dark:text-[#B4C4DC]">{statusMeta.summary}</p>

            {matchedApplication.reviewerNotes && (
              <div className="rounded-[10px] border border-[#E2E8F0] bg-white p-3.5 text-xs text-[#475569] dark:border-white/10 dark:bg-[#0F213B] dark:text-[#B4C4DC]">
                <strong className="text-[#07152C] dark:text-white">Notes:</strong>{' '}
                {matchedApplication.reviewerNotes}
              </div>
            )}
          </div>
        </Card>
      )}
    </AccountPageShell>
  );
}
