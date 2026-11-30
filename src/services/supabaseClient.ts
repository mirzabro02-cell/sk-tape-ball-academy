import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase Client Configuration & Initialization Layer
 *
 * Requirements:
 * - Never expose or accept service_role / secret keys in frontend code.
 * - Support both legacy anon JWT keys and modern Supabase publishable keys.
 * - Safely validate environment variables without crashing the app at import/page load.
 * - Prevent database/auth operations if unconfigured, raising clear developer-friendly errors.
 */

export interface SupabaseConfigStatus {
  isConfigured: boolean;
  urlPresent: boolean;
  anonKeyPresent: boolean;
  error?: string | null;
}

const PLACEHOLDER_URL_PATTERNS = [
  'your-project',
  'your-project-id',
  'your-project-ref',
  'example.supabase.co',
];

const PLACEHOLDER_KEY_PATTERNS = [
  'your-anon',
  'your-anon-public-key',
  'your-anon-key',
  'my_anon_key',
];

function isPlaceholder(value: string, placeholders: string[]): boolean {
  const normalized = value.trim().toLowerCase();
  return placeholders.some((pattern) => normalized.includes(pattern));
}

function isServiceRoleKey(key: string): boolean {
  const trimmed = key.trim();
  if (
    trimmed.toLowerCase().includes('service_role') ||
    trimmed.startsWith('sb_secret_') ||
    trimmed.startsWith('sbs_')
  ) {
    return true;
  }

  // Inspect JWT payload if key is in standard JWT format (legacy anon/service_role keys)
  if (trimmed.startsWith('eyJ') && trimmed.includes('.')) {
    try {
      const parts = trimmed.split('.');
      if (parts.length >= 2) {
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(
          atob(base64)
            .split('')
            .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
            .join(''),
        );
        const parsed = JSON.parse(jsonPayload);
        if (parsed.role === 'service_role') {
          return true;
        }
      }
    } catch {
      // In case of base64/JSON decode failure, fail open for JWT parse
    }
  }

  return false;
}

function validateConfigurationValues(
  rawUrl: string | null | undefined,
  rawAnonKey: string | null | undefined,
  serverError?: string | null,
): {
  isValid: boolean;
  url: string | null;
  anonKey: string | null;
  error: string | null;
} {
  if (serverError && (!rawUrl || !rawAnonKey)) {
    return {
      isValid: false,
      url: null,
      anonKey: null,
      error: serverError,
    };
  }

  const url = rawUrl?.trim() || null;
  const anonKey = rawAnonKey?.trim() || null;

  if (!url || !anonKey) {
    return {
      isValid: false,
      url,
      anonKey,
      error:
        'Missing Supabase credentials. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in AI Studio Secrets or .env.local.',
    };
  }

  if (isPlaceholder(url, PLACEHOLDER_URL_PATTERNS)) {
    return {
      isValid: false,
      url,
      anonKey,
      error:
        'VITE_SUPABASE_URL contains placeholder text. Replace it with your actual Supabase project URL.',
    };
  }

  if (isPlaceholder(anonKey, PLACEHOLDER_KEY_PATTERNS)) {
    return {
      isValid: false,
      url,
      anonKey,
      error:
        'VITE_SUPABASE_ANON_KEY contains placeholder text. Replace it with your actual Supabase anon or publishable key.',
    };
  }

  let normalizedUrl: string;
  try {
    const parsedUrl = new URL(url);
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      return {
        isValid: false,
        url,
        anonKey,
        error: `VITE_SUPABASE_URL must use http: or https: protocol (received "${url}").`,
      };
    }
    if (
      parsedUrl.hostname === 'supabase.com' ||
      parsedUrl.hostname.endsWith('.supabase.com')
    ) {
      return {
        isValid: false,
        url,
        anonKey,
        error:
          'VITE_SUPABASE_URL is a supabase.com dashboard URL. Replace it with your Project API URL (https://<project-ref>.supabase.co).',
      };
    }
    const hasExtraPath = parsedUrl.pathname !== '/' && parsedUrl.pathname !== '';
    if (
      (hasExtraPath || parsedUrl.search || parsedUrl.hash) &&
      !parsedUrl.hostname.endsWith('.supabase.co')
    ) {
      return {
        isValid: false,
        url,
        anonKey,
        error: `VITE_SUPABASE_URL must be the Supabase project base URL only (https://<project-ref>.supabase.co) with no extra path (received "${url}").`,
      };
    }
    normalizedUrl = parsedUrl.origin;
  } catch {
    return {
      isValid: false,
      url,
      anonKey,
      error: `VITE_SUPABASE_URL is not a valid URL (received "${url}").`,
    };
  }

  if (isServiceRoleKey(anonKey)) {
    return {
      isValid: false,
      url: normalizedUrl,
      anonKey: null,
      error:
        'SECURITY VIOLATION: A service_role secret key was provided to VITE_SUPABASE_ANON_KEY. Never expose service_role or admin secret keys in frontend client code! Use the public anon or publishable key instead.',
    };
  }

  return {
    isValid: true,
    url: normalizedUrl,
    anonKey,
    error: null,
  };
}

const RECOVERY_FLOW_STORAGE_KEY = 'sk_supabase_recovery_flow';

export function isRecoveryUrlInBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash;
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  const type = searchParams.get('type') ?? hashParams.get('type');
  if (type === 'recovery') {
    return true;
  }
  if (window.location.pathname === '/reset-password' && searchParams.has('code')) {
    return true;
  }
  return false;
}

let memoryRecoveryFlow = isRecoveryUrlInBrowser();
if (memoryRecoveryFlow && typeof window !== 'undefined') {
  try {
    window.sessionStorage.setItem(RECOVERY_FLOW_STORAGE_KEY, '1');
  } catch {
    // Ignore sessionStorage errors in restricted browser contexts
  }
}

export function markPasswordRecoveryFlow(): void {
  memoryRecoveryFlow = true;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(RECOVERY_FLOW_STORAGE_KEY, '1');
    } catch {
      // Ignore sessionStorage errors
    }
  }
}

export function clearPasswordRecoveryFlow(): void {
  memoryRecoveryFlow = false;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.removeItem(RECOVERY_FLOW_STORAGE_KEY);
    } catch {
      // Ignore sessionStorage errors
    }
  }
}

export function isPasswordRecoveryFlow(): boolean {
  if (memoryRecoveryFlow || isRecoveryUrlInBrowser()) {
    return true;
  }
  if (typeof window !== 'undefined') {
    try {
      return window.sessionStorage.getItem(RECOVERY_FLOW_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }
  return false;
}

let configResult = validateConfigurationValues(
  import.meta.env.VITE_SUPABASE_URL as string | undefined,
  import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined,
);

let rawClient: SupabaseClient | null = null;

export let isSupabaseConfigured = false;
export let rawSupabase: SupabaseClient | null = null;

function applyConfiguration(nextConfig: ReturnType<typeof validateConfigurationValues>): void {
  const unchanged =
    rawClient !== null &&
    configResult.isValid === nextConfig.isValid &&
    configResult.url === nextConfig.url &&
    configResult.anonKey === nextConfig.anonKey;

  configResult = nextConfig;
  isSupabaseConfigured = nextConfig.isValid;

  if (unchanged) {
    return;
  }

  if (nextConfig.isValid && nextConfig.url && nextConfig.anonKey) {
    rawClient = createClient(nextConfig.url, nextConfig.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
    rawSupabase = rawClient;

    rawClient.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        markPasswordRecoveryFlow();
      } else if (event === 'SIGNED_OUT') {
        clearPasswordRecoveryFlow();
      }
    });
  } else {
    rawClient = null;
    rawSupabase = null;
  }
}

if (configResult.isValid) {
  applyConfiguration(configResult);
}

let initPromise: Promise<SupabaseConfigStatus> | null = null;

export async function initSupabaseClient(): Promise<SupabaseConfigStatus> {
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    try {
      const response = await fetch('/api/supabase-config', {
        method: 'GET',
        cache: 'no-store',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });

      const contentType = response.headers.get('content-type') ?? '';
      if (response.ok && contentType.includes('application/json')) {
        const payload = (await response.json()) as {
          configured?: boolean;
          url?: string | null;
          anonKey?: string | null;
          error?: string | null;
        };

        if (payload.url && payload.anonKey) {
          const validated = validateConfigurationValues(payload.url, payload.anonKey);
          applyConfiguration(validated);
          return getSupabaseConfigStatus();
        }

        if (!isSupabaseConfigured) {
          const envFallback = validateConfigurationValues(
            import.meta.env.VITE_SUPABASE_URL as string | undefined,
            import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined,
            payload.error,
          );
          applyConfiguration(envFallback);
          return getSupabaseConfigStatus();
        }
      }
    } catch {
      // Fall back to build-time Vite env vars if runtime endpoint is unavailable
    }

    if (!isSupabaseConfigured && configResult.error && import.meta.env.DEV) {
      if (configResult.error.includes('SECURITY VIOLATION')) {
        console.error(
          `%c[Supabase Security Error] ${configResult.error}`,
          'color: red; font-weight: bold; font-size: 14px;',
        );
      } else {
        console.info(
          `%c[Supabase] Unconfigured State: ${configResult.error}`,
          'color: #D9A52E; font-weight: 500;',
        );
      }
    }

    return getSupabaseConfigStatus();
  })();

  return initPromise;
}

/**
 * Returns current configuration status details.
 */
export function getSupabaseConfigStatus(): SupabaseConfigStatus {
  return {
    isConfigured: configResult.isValid,
    urlPresent: Boolean(configResult.url),
    anonKeyPresent: Boolean(configResult.anonKey),
    error: configResult.error,
  };
}

/**
 * Safe Supabase client proxy.
 *
 * If valid Supabase credentials are configured, delegates all calls directly to the
 * initialized SupabaseClient.
 *
 * If unconfigured, does NOT crash the application on page load, but immediately blocks
 * database/auth operations with a clear developer-friendly error message if accessed.
 */
export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    if (rawClient) {
      const value = (rawClient as unknown as Record<string | symbol, unknown>)[prop];
      return typeof value === 'function' ? value.bind(rawClient) : value;
    }

    throw new Error(
      `[Supabase Unconfigured] Cannot access 'supabase.${String(prop)}()'. ${configResult.error || 'Please configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'}`,
    );
  },
});
