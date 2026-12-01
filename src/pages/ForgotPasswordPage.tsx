import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Mail } from 'lucide-react';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import {
  getSupabaseConfigStatus,
  isSupabaseConfigured,
  rawSupabase,
} from '@/src/services/supabaseClient';
import { isValidEmailAddress } from '@/src/utils/validation';
import { AccountPageShell } from '@/src/components/account/AccountPageShell';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';

interface ForgotPasswordLocationState {
  email?: string;
  fromAdminPortal?: boolean;
}

export function ForgotPasswordPage() {
  useDocumentTitle('Forgot Password');
  const location = useLocation();
  const routeState = (location.state as ForgotPasswordLocationState | null) ?? null;
  const fromAdminPortal = Boolean(routeState?.fromAdminPortal);

  const [email, setEmail] = useState(routeState?.email ?? '');
  const [error, setError] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmittedEmail(null);

    const cleaned = email.trim();
    if (!cleaned) {
      setError('Please enter your account email address.');
      return;
    }
    if (!isValidEmailAddress(cleaned)) {
      setError('Please enter a valid email address (for example, name@example.com).');
      return;
    }

    if (!isSupabaseConfigured || !rawSupabase) {
      const configStatus = getSupabaseConfigStatus();
      setError(
        configStatus.error ||
          'Supabase Auth is not configured in this environment. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to send recovery emails.',
      );
      return;
    }

    setError(undefined);
    setIsSubmitting(true);

    try {
      const redirectTo = `${window.location.origin}/reset-password`;
      const { error: resetError } = await rawSupabase.auth.resetPasswordForEmail(cleaned, {
        redirectTo,
      });

      if (resetError) {
        setError(resetError.message || 'Unable to send password recovery email.');
        return;
      }

      setSubmittedEmail(cleaned);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unexpected error while requesting password recovery email.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AccountPageShell
      kicker="Account Recovery"
      title="Forgot Password"
      description="Enter your account email address to receive a Supabase password recovery link."
      maxWidth="md"
    >
      <Card padding="lg" className="space-y-6">
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <Input
            label="Account Email Address"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) {
                setError(undefined);
              }
              setSubmittedEmail(null);
            }}
            error={error}
            required
          />

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[10px] border border-[#C8202B]/30 bg-[#C8202B]/10 px-4 py-3 text-sm text-[#C8202B] dark:text-[#FCA5A5]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {submittedEmail && (
            <div
              role="status"
              className="rounded-[12px] border border-[#07152C]/20 bg-[#F5F7FA] p-4 space-y-2 text-sm text-[#07152C] dark:border-white/15 dark:bg-[#07152C] dark:text-[#E2E8F0]"
            >
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#8B6508] dark:text-[#D5A52B]" aria-hidden="true" />
                <span>Recovery Email Sent</span>
              </div>
              <p className="leading-relaxed text-[#475569] dark:text-[#B4C4DC]">
                If an account exists for{' '}
                <strong className="text-[#07152C] dark:text-white">{submittedEmail}</strong>, a
                password recovery email has been sent. Open the link in your inbox (or spam folder)
                to set a new password.
              </p>
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            disabled={isSubmitting}
            className="gap-2"
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            <span>{isSubmitting ? 'Sending Recovery Email...' : 'Send Recovery Email'}</span>
          </Button>
        </form>

        <div className="border-t border-[#E2E8F0] pt-5 flex flex-wrap items-center justify-between gap-3 text-sm dark:border-white/10">
          <Link
            to={fromAdminPortal ? '/sk-portal/login' : '/login'}
            className="font-semibold text-[#07152C] underline-offset-4 hover:text-[#C8202B] hover:underline dark:text-[#D5A52B] dark:hover:text-white"
          >
            {fromAdminPortal ? 'Back to Admin Sign In' : 'Back to Login'}
          </Link>
          {fromAdminPortal ? (
            <Link
              to="/login"
              className="text-[#475569] font-medium hover:text-[#07152C] dark:text-[#B4C4DC] dark:hover:text-white"
            >
              Player Account Login
            </Link>
          ) : (
            <Link
              to="/sk-portal/login"
              className="text-[#475569] font-medium hover:text-[#07152C] dark:text-[#B4C4DC] dark:hover:text-white"
            >
              Admin Portal Sign In
            </Link>
          )}
        </div>
      </Card>
    </AccountPageShell>
  );
}
