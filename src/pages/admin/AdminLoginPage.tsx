import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { useAdminAuth } from '@/src/context/AdminAuthContext';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { ACADEMY_BRAND } from '@/src/data/brand';
import { OFFICIAL_LOGO_CONFIG } from '@/src/assets/branding';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { PasswordInput } from '@/src/components/ui/PasswordInput';
import { ThemeToggle } from '@/src/components/ui/ThemeToggle';

export function AdminLoginPage() {
  useDocumentTitle('Management Portal Sign In');
  const navigate = useNavigate();
  const location = useLocation();
  const {
    isLoading,
    isAuthenticated,
    isSupabaseMode,
    hasLocalOperatorSetup,
    lockoutRemainingSec,
    signIn,
    registerLocalOperator,
  } = useAdminAuth();

  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('Sami Khan');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const destination =
    (location.state as { from?: string } | null)?.from || '/sk-portal';

  if (!isLoading && isAuthenticated) {
    return <Navigate to={destination} replace />;
  }

  const isFirstTimeSetup = !isSupabaseMode && !hasLocalOperatorSetup;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      if (isFirstTimeSetup) {
        if (password !== confirmPassword) {
          setErrorMessage('Passwords do not match.');
          return;
        }
        const result = await registerLocalOperator(email, displayName, password);
        if (!result.ok) {
          setErrorMessage(result.error ?? 'Could not configure operator access.');
          return;
        }
        navigate(destination, { replace: true });
        return;
      }

      const result = await signIn(email, password);
      if (!result.ok) {
        setErrorMessage(result.error ?? 'Sign in failed.');
        return;
      }
      navigate(destination, { replace: true });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#07152C] flex flex-col justify-center px-4 py-12 text-white relative">
      <div className="fixed top-4 right-4 z-20">
        <ThemeToggle variant="header" />
      </div>

      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <img
            src={OFFICIAL_LOGO_CONFIG.src}
            alt={OFFICIAL_LOGO_CONFIG.alt}
            className="h-20 w-auto object-contain"
          />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#D5A52B]">
              Protected Management Access
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-white">
              {ACADEMY_BRAND.name}
            </h1>
          </div>
        </div>

        <Card
          padding="lg"
          className="bg-white text-[#07152C] border-[#E2E8F0] dark:bg-[#0F213B] dark:text-white dark:border-white/15"
        >
          {!isSupabaseMode && (
            <div className="mb-4 rounded-[10px] border border-[#D5A52B]/60 bg-[#D5A52B]/12 px-3.5 py-2.5 text-[11px] leading-relaxed text-[#07152C] dark:text-[#F0CB65]">
              <strong className="font-bold">Local Preview Mode (Supabase Unconfigured):</strong>{' '}
              Browser-only operator login is active for offline/preview testing. Configure{' '}
              <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> to enforce production
              Supabase Auth (<code className="font-mono">profiles.role = admin</code>).
            </div>
          )}

          <div className="space-y-1.5 border-b border-[#E2E8F0] pb-4 mb-5 dark:border-white/10">
            <div className="flex items-center gap-2 text-xs font-bold text-[#07152C] dark:text-white">
              <Lock className="h-4 w-4 text-[#8B6508] dark:text-[#D5A52B]" aria-hidden="true" />
              <span>
                {isFirstTimeSetup
                  ? 'Initial Local Preview Operator Setup'
                  : 'Administrator Sign In'}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#64748B] dark:text-[#A3B4CC]">
              {isFirstTimeSetup
                ? 'Set a local preview email and password for this browser while Supabase is unconfigured.'
                : isSupabaseMode
                  ? 'Sign in with your Supabase administrator account (verified via profiles.role = admin).'
                  : 'Enter your local preview operator credentials configured on this browser.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isFirstTimeSetup && (
              <Input
                label="Administrator Name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            )}

            <Input
              label="Administrator Email"
              type="email"
              autoComplete="username"
              placeholder="name@domain.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <PasswordInput
              label="Password"
              autoComplete={isFirstTimeSetup ? 'new-password' : 'current-password'}
              placeholder={isFirstTimeSetup ? 'Minimum 8 characters' : 'Enter password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <div className="flex justify-end -mt-1">
              <Link
                to="/forgot-password"
                state={{ email: email.trim(), fromAdminPortal: true }}
                className="text-xs font-semibold text-[#07152C] underline-offset-4 hover:text-[#C8202B] hover:underline dark:text-[#D5A52B] dark:hover:text-white"
              >
                Forgot password?
              </Link>
            </div>

            {isFirstTimeSetup && (
              <PasswordInput
                label="Confirm Password"
                autoComplete="new-password"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            )}

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[10px] border border-[#C8202B]/30 bg-[#C8202B]/10 px-3.5 py-2.5 text-xs font-semibold text-[#C8202B] dark:border-[#F87171]/35 dark:text-[#FCA5A5]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            {lockoutRemainingSec > 0 && (
              <p className="text-xs font-semibold text-[#C8202B] dark:text-[#FCA5A5] tabular-nums">
                Sign in temporarily paused ({lockoutRemainingSec}s remaining).
              </p>
            )}

            <Button
              type="submit"
              variant="primary"
              fullWidth
              disabled={submitting || lockoutRemainingSec > 0}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>
                {submitting
                  ? 'Verifying...'
                  : isFirstTimeSetup
                    ? 'Create Admin Access & Enter Portal'
                    : 'Sign In to Management Portal'}
              </span>
            </Button>
          </form>
        </Card>

        <div className="text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-white/75 hover:text-[#D5A52B] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Return to Public Website</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
