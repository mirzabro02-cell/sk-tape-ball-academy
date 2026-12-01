import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Home,
  ShieldCheck,
} from 'lucide-react';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { AccountPageShell } from '@/src/components/account/AccountPageShell';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';

interface ConfirmationLocationState {
  confirmed?: boolean;
  trackingCode?: string;
  studentName?: string;
  localOnly?: boolean;
}

export function RegistrationConfirmationPage() {
  useDocumentTitle('Registration Confirmation');
  const location = useLocation();
  const [copied, setCopied] = useState(false);

  const navigationState = (location.state as ConfirmationLocationState | null) ?? null;
  const localOnly = navigationState?.localOnly === true;
  const trackingCode = (navigationState?.trackingCode ?? '').trim().toUpperCase();
  const studentName = (navigationState?.studentName ?? '').trim();
  const isConfirmed = Boolean(navigationState?.confirmed && trackingCode);

  async function handleCopyTrackingCode() {
    if (!trackingCode) return;
    try {
      await navigator.clipboard.writeText(trackingCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  if (!isConfirmed) {
    return (
      <AccountPageShell
        kicker="Admissions Confirmation"
        title="No Active Submission"
        description="Submit a registration application first, or check an existing application status using your CNIC and 4-character tracking code."
        maxWidth="lg"
      >
        <Card padding="lg" className="space-y-6">
          <div className="flex items-start gap-3 rounded-[12px] border border-[#E2E8F0] bg-[#F5F7FA] p-4 dark:border-white/10 dark:bg-[#07152C]">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-[#8B6508] dark:text-[#D5A52B]"
              aria-hidden="true"
            />
            <div className="space-y-1 text-sm text-[#475569] dark:text-[#B4C4DC]">
              <p className="font-semibold text-[#07152C] dark:text-white">
                No verified registration submission was found for this page view.
              </p>
              <p>
                Private tracking codes are shown only once immediately after registration and are
                not saved in the URL or browser storage.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button to="/register" variant="primary" size="lg" className="gap-2">
              <span>Go to Registration</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button to="/application-status" variant="outline" size="lg">
              Track Application
            </Button>
          </div>
        </Card>
      </AccountPageShell>
    );
  }

  return (
    <AccountPageShell
      kicker="Admissions Confirmation"
      title={localOnly ? 'Local Preview Only' : 'Application Submitted'}
      description={
        localOnly
          ? 'This preview record is stored only in this browser session. It was not sent to SK Tape Ball Academy.'
          : 'Your registration application was submitted to SK Tape Ball Academy.'
      }
      maxWidth="lg"
    >
      <Card padding="lg" className="space-y-6">
        <div className="flex flex-col items-center space-y-4 border-b border-[#E2E8F0] pb-6 text-center dark:border-white/10">
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-[#07152C] text-[#D5A52B] shadow-sm dark:border dark:border-[#D5A52B]/40 dark:bg-[#162B4D]">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>

          <div className="max-w-xl space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C8202B] dark:text-[#D5A52B]">
              {localOnly ? 'Not Sent — Local Preview' : 'Registration Saved'}
            </p>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#07152C] dark:text-white">
              {studentName
                ? `Thank You, ${studentName}`
                : 'Thank You for Applying to SK Tape Ball Academy'}
            </h2>
            <p className="text-sm leading-relaxed text-[#475569] dark:text-[#B4C4DC]">
              Use the CNIC entered on your form together with the private tracking code below to
              check your application review status.
            </p>
          </div>
        </div>

        <div className="space-y-3 rounded-[14px] border border-[#D5A52B]/60 bg-[#F5F7FA] p-5 dark:bg-[#07152C]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-[#7F95B8]">
                Private Tracking Code
              </p>
              <p className="font-mono text-3xl font-extrabold tracking-[0.28em] text-[#07152C] dark:text-white">
                {trackingCode}
              </p>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => void handleCopyTrackingCode()}
              className="self-start sm:self-center gap-2"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-[#D5A52B]" aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
            </Button>
          </div>

          <div className="flex items-start gap-2.5 border-t border-[#E2E8F0] pt-3 text-xs font-semibold text-[#07152C] dark:border-white/10 dark:text-[#E2E8F0]">
            <ShieldCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-[#8B6508] dark:text-[#D5A52B]"
              aria-hidden="true"
            />
            <p>Save this tracking code and do not share it with anyone.</p>
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-base font-bold text-[#07152C] dark:text-white">Application Review</h3>
          <p className="text-sm text-[#475569] dark:text-[#B4C4DC]">
            Your application status is currently Pending. Return to Track Application anytime with
            your CNIC and this 4-character tracking code to view status updates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button to="/" variant="outline" size="lg" className="gap-2">
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Return Home</span>
          </Button>
          <Button to="/application-status" variant="primary" size="lg" className="gap-2">
            <span>Track Application</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Link
            to="/register"
            className="ml-auto text-sm font-semibold text-[#07152C] underline-offset-4 hover:text-[#C8202B] hover:underline dark:text-[#D5A52B] dark:hover:text-white"
          >
            Submit Another Application
          </Link>
        </div>
      </Card>
    </AccountPageShell>
  );
}
