import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Home,
} from 'lucide-react';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { AccountPageShell } from '@/src/components/account/AccountPageShell';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';

export function RegistrationConfirmationPage() {
  useDocumentTitle('Registration Confirmation');
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const rawRef = (searchParams.get('ref') ?? '').trim();
  const navigationState = location.state as { confirmed?: boolean; localOnly?: boolean } | null;
  const localOnly = navigationState?.localOnly === true || /^LOCAL-APP-/i.test(rawRef);
  const refCode =
    !localOnly && rawRef && rawRef.toUpperCase() !== 'PENDING-REF' ? rawRef : '';
  const studentName = (searchParams.get('name') ?? '').trim();
  const isConfirmed = Boolean(navigationState?.confirmed || refCode);

  if (!isConfirmed) {
    return (
      <AccountPageShell
        kicker="Admissions Confirmation"
        title="No Active Submission"
        description="Submit a registration application first, or check an existing application status using your persisted reference ID."
        maxWidth="lg"
      >
        <Card padding="lg" className="space-y-6">
          <div className="flex items-start gap-3 rounded-[12px] border border-[#E2E8F0] bg-[#F5F7FA] p-4 dark:border-white/10 dark:bg-[#07152C]">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#8B6508] dark:text-[#D5A52B]" aria-hidden="true" />
            <div className="space-y-1 text-sm text-[#475569] dark:text-[#B4C4DC]">
              <p className="font-semibold text-[#07152C] dark:text-white">
                No verified registration submission was found for this page view.
              </p>
              <p>
                Please complete the registration form to submit an application, or use Track
                Application if you already received a reference ID.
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
          ? 'This preview record is stored only in this browser. It was not sent to SK Tape Ball Academy.'
          : 'Your registration application was submitted to SK Tape Ball Academy.'
      }
      maxWidth="lg"
    >
      <Card padding="lg" className="space-y-6">
        <div className="flex flex-col items-center text-center space-y-4 border-b border-[#E2E8F0] pb-6 dark:border-white/10">
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-[#07152C] text-[#D5A52B] shadow-sm dark:bg-[#162B4D] dark:border dark:border-[#D5A52B]/40">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>

          <div className="space-y-2 max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C8202B] dark:text-[#D5A52B]">
              {localOnly ? 'Not Sent — Local Preview' : 'Registration Saved'}
            </p>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#07152C] dark:text-white">
              {studentName
                ? `Thank You, ${studentName}`
                : 'Thank You for Applying to SK Tape Ball Academy'}
            </h2>
            <p className="text-sm leading-relaxed text-[#475569] dark:text-[#B4C4DC]">
              {localOnly
                ? 'This record is stored only in this browser preview. It was not saved to the academy database and cannot be tracked by academy staff.'
                : refCode
                  ? 'Your admission details have been saved. Please keep the persisted reference ID below to track your application status.'
                  : 'Your application was submitted, but a reference ID was not returned. Application tracking is unavailable until a reference ID is available.'}
            </p>
          </div>
        </div>

        {refCode ? (
          <div className="rounded-[12px] border border-[#D5A52B]/60 bg-[#F5F7FA] p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between dark:bg-[#07152C]">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-[#7F95B8]">
                Application Reference ID
              </p>
              <p className="font-mono text-lg font-bold tracking-wide break-all text-[#07152C] dark:text-white">
                {refCode}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-[10px] border border-[#07152C]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#07152C] dark:border-white/15 dark:bg-[#0F213B] dark:text-[#D5A52B]">
              <ClipboardCheck className="h-3.5 w-3.5 text-[#8B6508] dark:text-[#D5A52B]" aria-hidden="true" />
              <span>Pending Review</span>
            </span>
          </div>
        ) : (
          <div className="rounded-[12px] border border-[#E2E8F0] bg-[#F5F7FA] p-4 flex items-start gap-3 text-xs leading-relaxed text-[#475569] dark:border-white/10 dark:bg-[#07152C] dark:text-[#B4C4DC]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#8B6508] dark:text-[#D5A52B]" aria-hidden="true" />
            <p>Application Reference ID: To be confirmed.</p>
          </div>
        )}

        <div className="space-y-3">
          <h3 className="text-base font-bold text-[#07152C] dark:text-white">Application Review</h3>
          <p className="text-sm text-[#475569] dark:text-[#B4C4DC]">
            Review steps and timing: To be confirmed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button to="/" variant="outline" size="lg" className="gap-2">
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Return Home</span>
          </Button>
          {refCode ? (
            <Button
              to={`/application-status?ref=${encodeURIComponent(refCode)}`}
              variant="primary"
              size="lg"
              className="gap-2"
            >
              <span>Track Application</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : null}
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
