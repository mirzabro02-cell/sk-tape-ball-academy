import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  clearPasswordRecoveryFlow,
  isPasswordRecoveryFlow,
  isRecoveryUrlInBrowser,
  isSupabaseConfigured,
  rawSupabase,
} from '@/src/services/supabaseClient';

const LOCAL_OPERATOR_KEY = 'sk_portal_operator_v1';
const LOCAL_SESSION_KEY = 'sk_portal_session_v1';
const DEFAULT_ADMIN_DISPLAY_NAME = 'Academy Administrator';
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 60_000;

function normalizeAdminDisplayName(raw: string | null | undefined): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  return trimmed || DEFAULT_ADMIN_DISPLAY_NAME;
}

interface StoredOperatorRecord {
  email: string;
  displayName: string;
  salt: string;
  passwordHash: string;
  kdf?: 'pbkdf2-100k' | 'sha256';
}

interface ActiveLocalSession {
  email: string;
  displayName: string;
  issuedAt: number;
}

export interface AdminUserSummary {
  email: string;
  displayName: string;
  authSource: 'supabase' | 'local-preview';
}

export interface AdminAuthResult {
  ok: boolean;
  error?: string;
}

export interface AdminAuthContextValue {
  isLoading: boolean;
  isAuthenticated: boolean;
  isVerifiedAdmin: boolean;
  isSupabaseMode: boolean;
  hasLocalOperatorSetup: boolean;
  user: AdminUserSummary | null;
  lockoutRemainingSec: number;
  signIn: (email: string, password: string) => Promise<AdminAuthResult>;
  registerLocalOperator: (
    email: string,
    displayName: string,
    password: string,
  ) => Promise<AdminAuthResult>;
  updateAdminDisplayName: (displayName: string) => Promise<AdminAuthResult>;
  signOut: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

async function deriveLegacySha256(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}:${password}`);
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function derivePbkdf2Hash(password: string, saltHex: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const saltBytes = new Uint8Array(
    saltHex.match(/.{1,2}/g)?.map((byte) => parseInt(byte, 16)) ?? [],
  );
  const derivedBits = await window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return Array.from(new Uint8Array(derivedBits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSalt(): string {
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function readStoredOperator(): StoredOperatorRecord | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_OPERATOR_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredOperatorRecord;
    if (!parsed.email || !parsed.passwordHash || !parsed.salt) return null;
    return parsed;
  } catch {
    return null;
  }
}

function readActiveLocalSession(): ActiveLocalSession | null {
  try {
    const raw = window.sessionStorage.getItem(LOCAL_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveLocalSession;
    if (!parsed.email) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<AdminUserSummary | null>(null);
  const [hasLocalOperatorSetup, setHasLocalOperatorSetup] = useState<boolean>(() =>
    typeof window !== 'undefined' ? Boolean(readStoredOperator()) : false,
  );
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState<number | null>(null);
  const [lockoutRemainingSec, setLockoutRemainingSec] = useState(0);

  useEffect(() => {
    if (!lockoutUntil) {
      setLockoutRemainingSec(0);
      return;
    }
    const tick = () => {
      const diff = Math.max(0, Math.ceil((lockoutUntil - Date.now()) / 1000));
      setLockoutRemainingSec(diff);
      if (diff <= 0) {
        setLockoutUntil(null);
        setFailedAttempts(0);
      }
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [lockoutUntil]);

  useEffect(() => {
    let active = true;

    async function verifySupabaseAdminSession(userId: string, email?: string) {
      if (!rawSupabase) return null;
      const { data: profile, error } = await rawSupabase
        .from('profiles')
        .select('role, full_name')
        .eq('id', userId)
        .maybeSingle();

      if (error || profile?.role !== 'admin') {
        await rawSupabase.auth.signOut();
        return null;
      }

      return {
        email: email ?? 'admin',
        displayName: normalizeAdminDisplayName(profile.full_name as string | null | undefined),
        authSource: 'supabase' as const,
      };
    }

    async function bootstrap() {
      if (isSupabaseConfigured && rawSupabase) {
        try {
          const {
            data: { session },
          } = await rawSupabase.auth.getSession();

          if (session?.user) {
            if (isPasswordRecoveryFlow() || isRecoveryUrlInBrowser()) {
              // Recovery sessions must never grant admin portal access.
              if (active) setUser(null);
            } else {
              const {
                data: { user: verifiedUser },
                error: userError,
              } = await rawSupabase.auth.getUser();

              if (userError || !verifiedUser) {
                await rawSupabase.auth.signOut();
                if (active) setUser(null);
              } else {
                const verified = await verifySupabaseAdminSession(
                  verifiedUser.id,
                  verifiedUser.email,
                );
                if (active) setUser(verified);
              }
            }
          }
        } catch {
          if (active) setUser(null);
        } finally {
          if (active) setIsLoading(false);
        }
        return;
      }

      const storedOp = readStoredOperator();
      const activeSess = readActiveLocalSession();
      if (active) {
        setHasLocalOperatorSetup(Boolean(storedOp));
        if (storedOp && activeSess && activeSess.email === storedOp.email) {
          setUser({
            email: activeSess.email,
            displayName: activeSess.displayName,
            authSource: 'local-preview',
          });
        }
        setIsLoading(false);
      }
    }

    bootstrap();

    if (isSupabaseConfigured && rawSupabase) {
      const {
        data: { subscription },
      } = rawSupabase.auth.onAuthStateChange((event, session) => {
        if (event === 'PASSWORD_RECOVERY') {
          if (active) setUser(null);
          return;
        }
        if (!session?.user || event === 'SIGNED_OUT') {
          if (active) setUser(null);
          return;
        }
        if (isPasswordRecoveryFlow() || isRecoveryUrlInBrowser()) {
          if (active) setUser(null);
          return;
        }
        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
          void verifySupabaseAdminSession(session.user.id, session.user.email).then((verified) => {
            if (active) setUser(verified);
          });
        }
      });
      return () => {
        active = false;
        subscription.unsubscribe();
      };
    }

    return () => {
      active = false;
    };
  }, []);

  async function signIn(email: string, password: string): Promise<AdminAuthResult> {
    if (lockoutUntil && Date.now() < lockoutUntil) {
      return {
        ok: false,
        error: `Too many failed attempts. Please wait ${lockoutRemainingSec}s before trying again.`,
      };
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      return { ok: false, error: 'Email and password are required.' };
    }

    if (isSupabaseConfigured && rawSupabase) {
      clearPasswordRecoveryFlow();
      const { data, error } = await rawSupabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (error || !data.user) {
        const nextAttempts = failedAttempts + 1;
        setFailedAttempts(nextAttempts);
        if (nextAttempts >= MAX_ATTEMPTS) setLockoutUntil(Date.now() + LOCKOUT_MS);
        return { ok: false, error: error?.message ?? 'Invalid admin credentials.' };
      }

      const { data: profile, error: profileError } = await rawSupabase
        .from('profiles')
        .select('role, full_name')
        .eq('id', data.user.id)
        .maybeSingle();

      if (profileError || profile?.role !== 'admin') {
        await rawSupabase.auth.signOut();
        return {
          ok: false,
          error: 'This account does not have administrator permissions (profiles.role = admin).',
        };
      }

      setFailedAttempts(0);
      setLockoutUntil(null);
      setUser({
        email: data.user.email ?? normalizedEmail,
        displayName: normalizeAdminDisplayName(profile.full_name as string | null | undefined),
        authSource: 'supabase',
      });
      return { ok: true };
    }

    const operator = readStoredOperator();
    if (!operator) {
      return {
        ok: false,
        error: 'No local preview operator is configured on this browser yet.',
      };
    }

    const attemptedHash =
      operator.kdf === 'pbkdf2-100k'
        ? await derivePbkdf2Hash(password, operator.salt)
        : await deriveLegacySha256(password, operator.salt);

    if (normalizedEmail !== operator.email || attemptedHash !== operator.passwordHash) {
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);
      if (nextAttempts >= MAX_ATTEMPTS) {
        setLockoutUntil(Date.now() + LOCKOUT_MS);
      }
      return { ok: false, error: 'Incorrect email or password.' };
    }

    setFailedAttempts(0);
    setLockoutUntil(null);

    const sessionPayload: ActiveLocalSession = {
      email: operator.email,
      displayName: operator.displayName,
      issuedAt: Date.now(),
    };
    window.sessionStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(sessionPayload));
    setUser({
      email: operator.email,
      displayName: operator.displayName,
      authSource: 'local-preview',
    });
    return { ok: true };
  }

  async function registerLocalOperator(
    email: string,
    displayName: string,
    password: string,
  ): Promise<AdminAuthResult> {
    if (isSupabaseConfigured) {
      return {
        ok: false,
        error: 'Supabase authentication is enabled. Sign in with an administrator account.',
      };
    }

    if (readStoredOperator()) {
      return {
        ok: false,
        error: 'A local preview operator is already registered on this browser.',
      };
    }

    const normalizedEmail = email.trim().toLowerCase();
    const cleanName = displayName.trim();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return { ok: false, error: 'Enter a valid administrator email address.' };
    }
    if (cleanName.length < 2) {
      return { ok: false, error: 'Enter an administrator display name.' };
    }
    if (password.length < 8) {
      return { ok: false, error: 'Password must be at least 8 characters long.' };
    }

    const salt = generateSalt();
    const passwordHash = await derivePbkdf2Hash(password, salt);

    const record: StoredOperatorRecord = {
      email: normalizedEmail,
      displayName: cleanName,
      salt,
      passwordHash,
      kdf: 'pbkdf2-100k',
    };
    window.localStorage.setItem(LOCAL_OPERATOR_KEY, JSON.stringify(record));
    window.sessionStorage.setItem(
      LOCAL_SESSION_KEY,
      JSON.stringify({
        email: normalizedEmail,
        displayName: cleanName,
        issuedAt: Date.now(),
      } satisfies ActiveLocalSession),
    );
    setHasLocalOperatorSetup(true);
    setUser({
      email: normalizedEmail,
      displayName: cleanName,
      authSource: 'local-preview',
    });
    return { ok: true };
  }

  async function updateAdminDisplayName(nextDisplayName: string): Promise<AdminAuthResult> {
    const trimmed = nextDisplayName.trim();
    const resolvedName = normalizeAdminDisplayName(trimmed);

    if (isSupabaseConfigured && rawSupabase) {
      const {
        data: { user: authUser },
        error: userError,
      } = await rawSupabase.auth.getUser();

      if (userError || !authUser) {
        return {
          ok: false,
          error: 'Your administrator session has expired. Sign in again before saving your profile name.',
        };
      }

      const { data: updatedProfile, error: updateError } = await rawSupabase
        .from('profiles')
        .update({ full_name: trimmed })
        .eq('id', authUser.id)
        .eq('role', 'admin')
        .select('id, role, full_name')
        .maybeSingle();

      if (updateError) {
        const isRlsError =
          updateError.code === '42501' ||
          updateError.message.toLowerCase().includes('row-level security') ||
          updateError.message.toLowerCase().includes('permission denied');
        return {
          ok: false,
          error: isRlsError
            ? 'Permission denied updating public.profiles.full_name. Ensure an admin self-update RLS policy exists on public.profiles.'
            : updateError.message,
        };
      }

      if (!updatedProfile || updatedProfile.role !== 'admin') {
        return {
          ok: false,
          error: 'Matching administrator profile row was not found in public.profiles.',
        };
      }

      const persistedName = normalizeAdminDisplayName(
        updatedProfile.full_name as string | null | undefined,
      );
      setUser((prev) =>
        prev
          ? { ...prev, displayName: persistedName }
          : {
              email: authUser.email ?? 'admin',
              displayName: persistedName,
              authSource: 'supabase',
            },
      );
      return { ok: true };
    }

    const storedOp = readStoredOperator();
    if (storedOp) {
      window.localStorage.setItem(
        LOCAL_OPERATOR_KEY,
        JSON.stringify({ ...storedOp, displayName: resolvedName }),
      );
    }
    const activeSess = readActiveLocalSession();
    if (activeSess) {
      window.sessionStorage.setItem(
        LOCAL_SESSION_KEY,
        JSON.stringify({ ...activeSess, displayName: resolvedName }),
      );
    }
    setUser((prev) => (prev ? { ...prev, displayName: resolvedName } : prev));
    return { ok: true };
  }

  async function signOut() {
    if (isSupabaseConfigured && rawSupabase) {
      await rawSupabase.auth.signOut();
    }
    window.sessionStorage.removeItem(LOCAL_SESSION_KEY);
    setUser(null);
  }

  return (
    <AdminAuthContext.Provider
      value={{
        isLoading,
        isAuthenticated: Boolean(user),
        isVerifiedAdmin: Boolean(
          user && (!isSupabaseConfigured || user.authSource === 'supabase'),
        ),
        isSupabaseMode: isSupabaseConfigured,
        hasLocalOperatorSetup,
        user,
        lockoutRemainingSec,
        signIn,
        registerLocalOperator,
        updateAdminDisplayName,
        signOut,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  }
  return ctx;
}
