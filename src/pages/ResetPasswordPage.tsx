import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Check, CheckCircle2, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { evaluatePasswordStrength } from '@/src/data/accountContent';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import {
  clearPasswordRecoveryFlow,
  getSupabaseConfigStatus,
  isPasswordRecoveryFlow,
  isSupabaseConfigured,
  markPasswordRecoveryFlow,
  rawSupabase,
} from '@/src/services/supabaseClient';
import { AccountPageShell } from '@/src/components/account/AccountPageShell';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { PasswordInput } from '@/src/components/ui/PasswordInput';

interface ResetErrors {
  newPassword?: string;
  confirmPassword?: string;
}

type RecoverySessionStatus = 'checking' | 'ready' | 'invalid' | 'completed';

export function ResetPasswordPage() {
  useDocumentTitle('Reset Password');

  const [sessionStatus, setSessionStatus] = useState<RecoverySessionStatus>('checking');
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<ResetErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function verifyRecoverySession() {
      if (!isSupabaseConfigured || !rawSupabase) {
        const configStatus = getSupabaseConfigStatus();
        if (active) {
          setSessionStatus('invalid');
          setRecoveryError(
            configStatus.error ||
              'Supabase Auth is not configured in this environment. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
          );
        }
        return;
      }

      const searchParams = new URLSearchParams(window.location.search);
      const hashString = window.location.hash.startsWith('#')
        ? window.location.hash.slice(1)
        : window.location.hash;
      const hashParams = new URLSearchParams(hashString);

      const urlErrorDescription =
        searchParams.get('error_description') ?? hashParams.get('error_description');
      const urlError = searchParams.get('error') ?? hashParams.get('error');

      if (urlError || urlErrorDescription) {
        clearPasswordRecoveryFlow();
        if (active) {
          setSessionStatus('invalid');
          setRecoveryError(
            urlErrorDescription ||
              'This password recovery link is invalid or has expired. Please request a new reset email.',
          );
        }
        return;
      }

      const tokenHash = searchParams.get('token_hash');
      const typeParam = searchParams.get('type');
      if (tokenHash && typeParam === 'recovery') {
        const { data: otpData, error: otpError } = await rawSupabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: 'recovery',
        });

        if (!active) return;

        if (otpError || !otpData.session) {
          clearPasswordRecoveryFlow();
          setSessionStatus('invalid');
          setRecoveryError(
            otpError?.message ||
              'This password recovery link is invalid or has expired. Please request a new reset email.',
          );
          return;
        }

        markPasswordRecoveryFlow();
        window.history.replaceState(null, '', window.location.pathname);
        setSessionEmail(otpData.session.user?.email ?? null);
        setSessionStatus('ready');
        return;
      }

      const { data: sessionData, error: sessionError } = await rawSupabase.auth.getSession();
      if (!active) return;

      if (sessionError) {
        setSessionStatus('invalid');
        setRecoveryError(sessionError.message);
        return;
      }

      if (sessionData.session && isPasswordRecoveryFlow()) {
        markPasswordRecoveryFlow();
        setSessionEmail(sessionData.session.user?.email ?? null);
        setSessionStatus('ready');
        return;
      }

      setSessionStatus('invalid');
      setRecoveryError(
        'No active password recovery session was found. Open the recovery link sent to your email or request a new reset email below.',
      );
    }

    const subscription =
      isSupabaseConfigured && rawSupabase
        ? rawSupabase.auth.onAuthStateChange((event, session) => {
            if (!active) return;
            if (event === 'PASSWORD_RECOVERY' && session) {
              markPasswordRecoveryFlow();
              setSessionEmail(session.user?.email ?? null);
              setRecoveryError(null);
              setSessionStatus('ready');
            }
          }).data.subscription
        : null;

    void verifyRecoverySession();

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  const strength = useMemo(() => evaluatePasswordStrength(newPassword), [newPassword]);

  const strengthBarColor =
    strength.label === 'Strong'
      ? 'bg-[#D5A52B]'
      : strength.label === 'Fair'
        ? 'bg-[#07152C] dark:bg-white'
        : 'bg-[#C8202B]';

  const strengthWidthPercent = newPassword ? Math.max(20, (strength.score / 5) * 100) : 0;

  function validate(): ResetErrors {
    const nextErrors: ResetErrors = {};

    if (!newPassword) {
      nextErrors.newPassword = 'Please enter a new password.';
    } else if (!strength.checks.minLength || strength.score < 3) {
      nextErrors.newPassword =
        'Choose at least 8 characters and meet at least 3 password strength criteria.';
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Please confirm your new password.';
    } else if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = 'Passwords do not match. Please re-enter carefully.';
    }

    return nextErrors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResetMessage(null);
    setSubmitError(null);

    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    if (!isSupabaseConfigured || !rawSupabase) {
      setSubmitError('Supabase Auth is not configured in this environment.');
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const { data: sessionData } = await rawSupabase.auth.getSession();
      if (!sessionData.session || !isPasswordRecoveryFlow()) {
        clearPasswordRecoveryFlow();
        setSessionStatus('invalid');
        setRecoveryError(
          'Your password recovery session has expired. Please request a new reset email.',
        );
        return;
      }

      const { error: updateError } = await rawSupabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        setSubmitError(updateError.message || 'Unable to update your password.');
        return;
      }

      clearPasswordRecoveryFlow();
      await rawSupabase.auth.signOut();

      setNewPassword('');
      setConfirmPassword('');
      setSessionStatus('completed');
      setResetMessage(
        'Your password has been updated. Please sign in with your new password to access your account.',
      );
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unexpected error while saving your new password.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const ruleItems = [
    { label: 'At least 8 characters', met: strength.checks.minLength },
    { label: 'One uppercase letter (A–Z)', met: strength.checks.hasUppercase },
    { label: 'One lowercase letter (a–z)', met: strength.checks.hasLowercase },
    { label: 'One number (0–9)', met: strength.checks.hasNumber },
    { label: 'One special character (!@#$)', met: strength.checks.hasSpecial },
  ];

  return (
    <AccountPageShell
      kicker="Account Security"
      title="Reset Password"
      description="Verify your Supabase recovery session and set a strong new password."
      maxWidth="md"
    >
      <Card padding="lg" className="space-y-6">
        {sessionStatus === 'checking' && (
          <div className="flex items-center gap-3 py-6 text-sm font-medium text-[#475569] dark:text-[#B4C4DC]">
            <Loader2 className="h-5 w-5 animate-spin text-[#8B6508] dark:text-[#D5A52B]" aria-hidden="true" />
            <span>Verifying your password recovery session...</span>
          </div>
        )}

        {sessionStatus === 'invalid' && (
          <div className="space-y-5">
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[10px] border border-[#C8202B]/30 bg-[#C8202B]/10 px-4 py-3.5 text-sm leading-relaxed text-[#C8202B] dark:text-[#FCA5A5]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {recoveryError ||
                  'This password recovery link is invalid or has expired. Please request a new reset email.'}
              </span>
            </div>

            <Link to="/forgot-password" className="block">
              <Button type="button" variant="primary" size="lg" fullWidth>
                Request New Recovery Email
              </Button>
            </Link>
          </div>
        )}

        {sessionStatus === 'completed' && resetMessage && (
          <div className="space-y-5">
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-[10px] border border-[#07152C]/20 bg-[#F5F7FA] px-4 py-3.5 text-sm leading-relaxed text-[#07152C] dark:border-white/15 dark:bg-[#07152C] dark:text-[#E2E8F0]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#8B6508] dark:text-[#D5A52B]" aria-hidden="true" />
              <span>{resetMessage}</span>
            </div>

            <Link to="/sk-portal/login" className="block">
              <Button type="button" variant="primary" size="lg" fullWidth className="gap-2">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Sign In to Management Portal</span>
              </Button>
            </Link>
          </div>
        )}

        {sessionStatus === 'ready' && (
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {sessionEmail && (
              <div className="rounded-[10px] border border-[#D5A52B]/40 bg-[#D5A52B]/10 px-4 py-2.5 text-xs font-medium text-[#07152C] dark:text-[#F0CB65]">
                Verified recovery session for <strong className="font-bold">{sessionEmail}</strong>
              </div>
            )}

            <PasswordInput
              label="New Password"
              autoComplete="new-password"
              placeholder="Enter new password"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (errors.newPassword) {
                  setErrors((prev) => ({ ...prev, newPassword: undefined }));
                }
                setSubmitError(null);
                setResetMessage(null);
              }}
              error={errors.newPassword}
              required
            />

            <div className="rounded-[12px] border border-[#E2E8F0] bg-[#F5F7FA] p-4 space-y-3 dark:border-white/10 dark:bg-[#07152C]">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-[#07152C] dark:text-white">Password Strength</span>
                <span
                  className={
                    strength.label === 'Strong' || strength.label === 'Fair'
                      ? 'text-[#07152C] dark:text-[#D5A52B]'
                      : 'text-[#C8202B] dark:text-[#FCA5A5]'
                  }
                >
                  {newPassword ? strength.label : 'Not entered'}
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-white/10">
                <div
                  className={`h-full transition-all duration-200 ${strengthBarColor}`}
                  style={{ width: `${strengthWidthPercent}%` }}
                />
              </div>

              <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 pt-1">
                {ruleItems.map((rule) => (
                  <li
                    key={rule.label}
                    className={`flex items-center gap-2 text-xs ${
                      rule.met
                        ? 'font-medium text-[#07152C] dark:text-white'
                        : 'text-[#64748B] dark:text-[#7F95B8]'
                    }`}
                  >
                    <span
                      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        rule.met
                          ? 'border-[#07152C] bg-[#07152C] text-[#D5A52B] dark:border-[#D5A52B] dark:bg-[#D5A52B] dark:text-[#07152C]'
                          : 'border-[#E2E8F0] bg-white text-transparent dark:border-white/15 dark:bg-[#0F213B]'
                      }`}
                    >
                      <Check className="h-2.5 w-2.5" aria-hidden="true" />
                    </span>
                    <span>{rule.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            <PasswordInput
              label="Confirm New Password"
              autoComplete="new-password"
              placeholder="Re-enter new password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (errors.confirmPassword) {
                  setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                }
                setSubmitError(null);
                setResetMessage(null);
              }}
              error={errors.confirmPassword}
              required
            />

            {(Object.keys(errors).length > 0 || submitError) && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[10px] border border-[#C8202B]/30 bg-[#C8202B]/10 px-4 py-3 text-sm text-[#C8202B] dark:text-[#FCA5A5]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {submitError || 'Please resolve the highlighted password requirements above.'}
                </span>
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
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>{isSubmitting ? 'Saving New Password...' : 'Save New Password'}</span>
            </Button>
          </form>
        )}

        <div className="border-t border-[#E2E8F0] pt-5 flex flex-wrap items-center justify-between gap-3 text-sm dark:border-white/10">
          <Link
            to="/sk-portal/login"
            className="font-semibold text-[#07152C] underline-offset-4 hover:text-[#C8202B] hover:underline dark:text-[#D5A52B] dark:hover:text-white"
          >
            Back to Admin Sign In
          </Link>
          <Link
            to="/forgot-password"
            className="text-[#475569] font-medium hover:text-[#07152C] dark:text-[#B4C4DC] dark:hover:text-white"
          >
            Request Another Reset
          </Link>
        </div>
      </Card>
    </AccountPageShell>
  );
}
