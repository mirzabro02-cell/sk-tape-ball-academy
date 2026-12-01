import dotenv from 'dotenv';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// dotenv/config loads only .env by default. Local setup uses .env.local, so
// load it explicitly while preserving shell/host environment variables.
dotenv.config({ path: path.join(__dirname, '.env.local') });
dotenv.config({ path: path.join(__dirname, '.env') });

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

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

const PUBLIC_SITEMAP_PATHS = [
  '/',
  '/about',
  '/programs',
  '/coaches',
  '/facilities',
  '/schedule',
  '/matches',
  '/achievements',
  '/reviews',
  '/gallery',
  '/updates',
  '/admissions',
  '/fees',
  '/faqs',
  '/contact',
] as const;

const APP_ROUTE_PATTERNS: RegExp[] = [
  ...PUBLIC_SITEMAP_PATHS.map((pathname) => new RegExp(`^${pathname}/?$`)),
  /^\/(?:programs|coaches|matches|players)\/[^/]+\/?$/,
  /^\/(?:privacy-policy|privacy|terms|admission-policy|refund-policy|child-safety|photography-consent)\/?$/,
  /^\/(?:register|registration-confirmation|application-status|login|forgot-password|reset-password|maintenance-preview)\/?$/,
  /^\/sk-portal(?:\/(?:login|students|coaches|programs|batches|schedules|schedule|admissions|fees|attendance|matches|achievements|gallery|reviews|testimonials|blog|website-content|reports|maintenance|settings))?\/?$/,
];

function isKnownAppPath(pathname: string): boolean {
  const normalizedPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  return APP_ROUTE_PATTERNS.some((pattern) => pattern.test(normalizedPath));
}

function getPublicSiteUrl(): string | null {
  const rawUrl = process.env.VITE_PUBLIC_SITE_URL?.trim();
  if (!rawUrl) return null;

  try {
    const parsed = new URL(rawUrl);
    if (
      parsed.protocol !== 'https:' ||
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash ||
      (parsed.pathname !== '/' && parsed.pathname !== '')
    ) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character] ?? character;
  });
}

function upsertHeadMeta(html: string, attribute: 'name' | 'property', key: string, value: string) {
  const matcher = new RegExp(`<meta\\b(?=[^>]*\\b${attribute}=[\"']${key}[\"'])[^>]*>`, 'i');
  const existing = html.match(matcher)?.[0];
  const content = escapeHtml(value);
  if (existing) {
    const updated = /\bcontent=[\"'][^\"']*[\"']/i.test(existing)
      ? existing.replace(/\bcontent=[\"'][^\"']*[\"']/i, `content=\"${content}\"`)
      : existing.replace(/\s*\/?>(?![\s\S])/, ` content=\"${content}\" />`);
    return html.replace(matcher, updated);
  }
  return html.replace('</head>', `  <meta ${attribute}=\"${key}\" content=\"${content}\" />\n</head>`);
}

function upsertCanonicalLink(html: string, url: string) {
  const matcher = /<link\b(?=[^>]*\brel=[\"']canonical[\"'])[^>]*>/i;
  const existing = html.match(matcher)?.[0];
  const href = escapeHtml(url);
  if (existing) {
    return html.replace(matcher, existing.replace(/\bhref=[\"'][^\"']*[\"']/i, `href=\"${href}\"`));
  }
  return html.replace('</head>', `  <link rel=\"canonical\" href=\"${href}\" />\n</head>`);
}

function createSitemapXml(siteUrl: string): string {
  const entries = PUBLIC_SITEMAP_PATHS.map((pathname) => {
    const location = new URL(pathname, `${siteUrl}/`).toString();
    return `  <url><loc>${escapeHtml(location)}</loc></url>`;
  }).join('\n');
  return `<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n${entries}\n</urlset>`;
}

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

  if (trimmed.startsWith('eyJ') && trimmed.includes('.')) {
    try {
      const parts = trimmed.split('.');
      if (parts.length >= 2) {
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = Buffer.from(base64, 'base64').toString('utf8');
        const parsed = JSON.parse(jsonPayload) as { role?: unknown };
        if (parsed.role === 'service_role') {
          return true;
        }
      }
    } catch {
      // Ignore malformed JWT segments
    }
  }

  return false;
}

function getPublicSupabaseConfig(): {
  configured: boolean;
  url: string | null;
  anonKey: string | null;
  error: string | null;
} {
  const url = process.env.VITE_SUPABASE_URL?.trim() || null;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY?.trim() || null;

  if (!url || !anonKey) {
    return {
      configured: false,
      url: null,
      anonKey: null,
      error:
        'Missing Supabase credentials in server environment (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY).',
    };
  }

  if (isPlaceholder(url, PLACEHOLDER_URL_PATTERNS)) {
    return {
      configured: false,
      url: null,
      anonKey: null,
      error: 'VITE_SUPABASE_URL contains placeholder text.',
    };
  }

  if (isPlaceholder(anonKey, PLACEHOLDER_KEY_PATTERNS)) {
    return {
      configured: false,
      url: null,
      anonKey: null,
      error: 'VITE_SUPABASE_ANON_KEY contains placeholder text.',
    };
  }

  let normalizedUrl: string;
  try {
    const parsedUrl = new URL(url);
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      return {
        configured: false,
        url: null,
        anonKey: null,
        error: `VITE_SUPABASE_URL must use http: or https: protocol.`,
      };
    }
    if (
      parsedUrl.hostname === 'supabase.com' ||
      parsedUrl.hostname.endsWith('.supabase.com')
    ) {
      return {
        configured: false,
        url: null,
        anonKey: null,
        error:
          'VITE_SUPABASE_URL in AI Studio Secrets is a supabase.com dashboard link. Replace it with your Project API URL (https://<project-ref>.supabase.co) from Supabase Project Settings → API.',
      };
    }
    const hasExtraPath = parsedUrl.pathname !== '/' && parsedUrl.pathname !== '';
    if (
      (hasExtraPath || parsedUrl.search || parsedUrl.hash) &&
      !parsedUrl.hostname.endsWith('.supabase.co')
    ) {
      return {
        configured: false,
        url: null,
        anonKey: null,
        error:
          'VITE_SUPABASE_URL must be the Supabase project base URL only (https://<project-ref>.supabase.co) with no extra path.',
      };
    }
    if (hasExtraPath || parsedUrl.search || parsedUrl.hash) {
      console.warn(
        `[Supabase Config] Stripped extra path "${parsedUrl.pathname}" from VITE_SUPABASE_URL so only the base project URL is used.`,
      );
    }
    normalizedUrl = parsedUrl.origin;
  } catch {
    return {
      configured: false,
      url: null,
      anonKey: null,
      error: 'VITE_SUPABASE_URL is not a valid URL.',
    };
  }

  if (isServiceRoleKey(anonKey)) {
    return {
      configured: false,
      url: null,
      anonKey: null,
      error:
        'SECURITY VIOLATION: A service_role or secret key was provided to VITE_SUPABASE_ANON_KEY. Only the public anon or publishable key may be exposed to the browser.',
    };
  }

  return {
    configured: true,
    url: normalizedUrl,
    anonKey,
    error: null,
  };
}

async function startServer() {
  const app = express();
  const isProduction = process.env.NODE_ENV === 'production';
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    const publicSiteUrl = getPublicSiteUrl();
    if (isProduction && req.secure) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    } else if (isProduction && publicSiteUrl && !req.path.startsWith('/api/')) {
      const httpsUrl = new URL(req.originalUrl, `${publicSiteUrl}/`);
      return res.redirect(308, httpsUrl.toString());
    }

    next();
  });

  app.get('/robots.txt', (_req: Request, res: Response) => {
    const publicSiteUrl = getPublicSiteUrl();
    const sitemapLine = publicSiteUrl ? `Sitemap: ${publicSiteUrl}/sitemap.xml\n` : '';
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /sk-portal/\nDisallow: /admin/\nDisallow: /register\nDisallow: /application-status\nDisallow: /registration-confirmation\nDisallow: /login\nDisallow: /forgot-password\nDisallow: /reset-password\nDisallow: /maintenance-preview\n${sitemapLine}`,
    );
  });

  app.get('/sitemap.xml', (_req: Request, res: Response) => {
    const publicSiteUrl = getPublicSiteUrl();
    if (!publicSiteUrl) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(503).type('text/plain').send(
        'Set VITE_PUBLIC_SITE_URL to the public HTTPS site origin to enable the sitemap.',
      );
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('application/xml').send(createSitemapXml(publicSiteUrl));
  });

  app.get('/api/supabase-config', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json(getPublicSupabaseConfig());
  });

  function getAdmissionsServerSecrets(): {
    configured: boolean;
    cnicHmacSecret: string | null;
    gatewaySecret: string | null;
    error: string | null;
  } {
    const cnicHmacSecret = process.env.ADMISSIONS_CNIC_HMAC_SECRET?.trim() || null;
    const gatewaySecret = process.env.ADMISSIONS_GATEWAY_SECRET?.trim() || null;
    const anonKey = process.env.VITE_SUPABASE_ANON_KEY?.trim() || '';
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';

    const isWeakOrPlaceholder = (value: string | null): boolean => {
      if (!value || value.length < 32) return true;
      const lower = value.toLowerCase();
      return (
        lower.includes('your-') ||
        lower.includes('change-me') ||
        lower.includes('secret-here') ||
        lower.includes('example') ||
        value === anonKey ||
        (Boolean(serviceRoleKey) && value === serviceRoleKey)
      );
    };

    if (isWeakOrPlaceholder(cnicHmacSecret)) {
      return {
        configured: false,
        cnicHmacSecret: null,
        gatewaySecret: null,
        error:
          'Server environment variable ADMISSIONS_CNIC_HMAC_SECRET is missing or shorter than 32 characters.',
      };
    }

    if (isWeakOrPlaceholder(gatewaySecret)) {
      return {
        configured: false,
        cnicHmacSecret: null,
        gatewaySecret: null,
        error:
          'Server environment variable ADMISSIONS_GATEWAY_SECRET is missing or shorter than 32 characters.',
      };
    }

    if (cnicHmacSecret === gatewaySecret) {
      return {
        configured: false,
        cnicHmacSecret: null,
        gatewaySecret: null,
        error:
          'ADMISSIONS_CNIC_HMAC_SECRET and ADMISSIONS_GATEWAY_SECRET must be separate secrets.',
      };
    }

    return {
      configured: true,
      cnicHmacSecret,
      gatewaySecret,
      error: null,
    };
  }

  app.get('/api/health', (_req: Request, res: Response) => {
    const config = getPublicSupabaseConfig();
    const admissionsSecrets = getAdmissionsServerSecrets();
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json({
      ok: true,
      supabaseConfigured: config.configured,
      admissionsSecretsConfigured: admissionsSecrets.configured,
      serverRoleConfigured: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()),
    });
  });

  app.use('/api/admissions', express.json({ limit: '64kb' }));

  interface RateWindowRecord {
    failures: number;
    firstFailureAt: number;
    lastFailureAt: number;
    blockedUntil: number;
  }

  const lookupRateStore = new Map<string, RateWindowRecord>();
  const submitRateStore = new Map<string, { count: number; resetAt: number }>();
  const LOOKUP_WINDOW_MS = 15 * 60 * 1000;
  const SUBMIT_WINDOW_MS = 15 * 60 * 1000;
  const MAX_SUBMIT_PER_WINDOW = 15;

  function hmacSha256Hex(secret: string, message: string): string {
    return crypto.createHmac('sha256', secret).update(message, 'utf8').digest('hex');
  }

  function formatServerCnicMasked(digits: string): string {
    return `${digits.slice(0, 5)}-*******-${digits.slice(12, 13)}`;
  }

  function getTrustedClientIp(req: Request): string {
    // Express resolves req.ip using app.set('trust proxy', 1), ignoring spoofed leftmost X-Forwarded-For entries.
    const rawIp = (req.ip || req.socket.remoteAddress || 'unknown').trim();
    return rawIp.replace(/^::ffff:/i, '') || 'unknown';
  }

  function getClientIpHash(req: Request, gatewaySecret: string): string {
    const clientIp = getTrustedClientIp(req);
    return hmacSha256Hex(gatewaySecret, `ip:v1:${clientIp}`);
  }

  function pruneExpiredRateEntries(now: number) {
    if (lookupRateStore.size > 2000) {
      for (const [k, rec] of lookupRateStore.entries()) {
        if (now - rec.lastFailureAt > LOOKUP_WINDOW_MS && rec.blockedUntil <= now) {
          lookupRateStore.delete(k);
        }
      }
    }
    if (submitRateStore.size > 2000) {
      for (const [k, rec] of submitRateStore.entries()) {
        if (rec.resetAt <= now) {
          submitRateStore.delete(k);
        }
      }
    }
  }

  function getActiveBlockRemainingSeconds(keys: string[], now: number): number {
    let maxRemainingMs = 0;
    for (const key of keys) {
      const rec = lookupRateStore.get(key);
      if (rec && rec.blockedUntil > now) {
        maxRemainingMs = Math.max(maxRemainingMs, rec.blockedUntil - now);
      }
    }
    return maxRemainingMs > 0 ? Math.ceil(maxRemainingMs / 1000) : 0;
  }

  function recordLookupFailure(keys: string[], now: number): {
    delayMs: number;
    blockedSeconds: number;
  } {
    let highestFailures = 0;
    let highestBlockMs = 0;

    for (const key of keys) {
      const existing = lookupRateStore.get(key);
      const expired =
        !existing ||
        (now - existing.firstFailureAt > LOOKUP_WINDOW_MS && existing.blockedUntil <= now);
      const failures = expired ? 1 : existing.failures + 1;
      const firstFailureAt = expired ? now : existing.firstFailureAt;

      let blockDurationMs = 0;
      if (failures >= 12) {
        blockDurationMs = 15 * 60 * 1000;
      } else if (failures >= 8) {
        blockDurationMs = 5 * 60 * 1000;
      } else if (failures >= 5) {
        blockDurationMs = 30 * 1000;
      }

      const blockedUntil = blockDurationMs > 0 ? now + blockDurationMs : existing?.blockedUntil ?? 0;
      lookupRateStore.set(key, {
        failures,
        firstFailureAt,
        lastFailureAt: now,
        blockedUntil,
      });

      highestFailures = Math.max(highestFailures, failures);
      if (blockedUntil > now) {
        highestBlockMs = Math.max(highestBlockMs, blockedUntil - now);
      }
    }

    const delayMs = Math.min(4000, highestFailures * 500);
    return {
      delayMs,
      blockedSeconds: highestBlockMs > 0 ? Math.ceil(highestBlockMs / 1000) : 0,
    };
  }

  function sleepMs(ms: number): Promise<void> {
    if (ms <= 0) return Promise.resolve();
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function getServerSupabaseHeaders(anonKey: string): Record<string, string> {
    const serverKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || anonKey;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      apikey: serverKey,
    };
    if (serverKey.startsWith('eyJ') && serverKey.split('.').length === 3) {
      headers.Authorization = `Bearer ${serverKey}`;
    }
    return headers;
  }

  function isValidRawCnicInput(raw: unknown): string | null {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed || !/^[\d\s-]+$/.test(trimmed)) return null;
    const digits = trimmed.replace(/\D/g, '');
    return /^\d{13}$/.test(digits) ? digits : null;
  }

  function normalizeTrackingCodeInput(raw: unknown): string | null {
    if (typeof raw !== 'string') return null;
    const upper = raw.trim().toUpperCase();
    return /^[A-Z][0-9][A-Z][0-9]$/.test(upper) ? upper : null;
  }

  app.post('/api/admissions/submit', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    const now = Date.now();
    pruneExpiredRateEntries(now);

    const config = getPublicSupabaseConfig();
    if (!config.configured || !config.url || !config.anonKey) {
      res.status(503).json({
        ok: false,
        error: config.error || 'Supabase is not configured on the server.',
      });
      return;
    }

    const secrets = getAdmissionsServerSecrets();
    if (!secrets.configured || !secrets.cnicHmacSecret || !secrets.gatewaySecret) {
      console.error('[Admissions Submit] HTTP 503 — server secrets missing or invalid');
      res.status(503).json({
        ok: false,
        error: secrets.error || 'Admissions security secrets are not configured on the server.',
      });
      return;
    }

    const ipHash = getClientIpHash(req, secrets.gatewaySecret);
    const submitRec = submitRateStore.get(ipHash);
    if (submitRec && submitRec.resetAt > now && submitRec.count >= MAX_SUBMIT_PER_WINDOW) {
      const retryAfterSeconds = Math.ceil((submitRec.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({
        ok: false,
        rateLimited: true,
        retryAfterSeconds,
        error: 'Too many registration submissions. Please wait before submitting again.',
      });
      return;
    }
    submitRateStore.set(ipHash, {
      count: submitRec && submitRec.resetAt > now ? submitRec.count + 1 : 1,
      resetAt: submitRec && submitRec.resetAt > now ? submitRec.resetAt : now + SUBMIT_WINDOW_MS,
    });

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const normalizedCnic = isValidRawCnicInput(body.cnic);
    if (!normalizedCnic) {
      res.status(400).json({
        ok: false,
        error:
          'Please enter a valid 13-digit CNIC (applicant’s own CNIC if available, otherwise parent/guardian CNIC).',
      });
      return;
    }

    const cnicMasked = formatServerCnicMasked(normalizedCnic);
    const cnicHash = hmacSha256Hex(secrets.cnicHmacSecret, `cnic:v1:${normalizedCnic}`);
    const ts = Math.floor(now / 1000);
    const sig = hmacSha256Hex(
      secrets.gatewaySecret,
      `submit:v1:${ts}:${ipHash}:${cnicHash}:${cnicMasked}`,
    );

    const payload = {
      applicant_name: typeof body.studentName === 'string' ? body.studentName.trim() : '',
      date_of_birth: typeof body.dateOfBirth === 'string' ? body.dateOfBirth.trim() : null,
      age: typeof body.age === 'number' && Number.isFinite(body.age) ? body.age : 0,
      is_minor: Boolean(body.isMinor),
      gender: typeof body.gender === 'string' && body.gender.trim() ? body.gender.trim() : null,
      city_area: typeof body.cityArea === 'string' ? body.cityArea.trim() : '',
      phone:
        (typeof body.studentPhone === 'string' && body.studentPhone.trim()) ||
        (typeof body.guardianPhone === 'string' ? body.guardianPhone.trim() : ''),
      email:
        (typeof body.studentEmail === 'string' && body.studentEmail.trim()) ||
        (typeof body.guardianEmail === 'string' && body.guardianEmail.trim()) ||
        null,
      student_phone:
        typeof body.studentPhone === 'string' && body.studentPhone.trim()
          ? body.studentPhone.trim()
          : null,
      student_email:
        typeof body.studentEmail === 'string' && body.studentEmail.trim()
          ? body.studentEmail.trim()
          : null,
      guardian_name: typeof body.guardianName === 'string' ? body.guardianName.trim() : '',
      relationship: typeof body.relationship === 'string' ? body.relationship.trim() : '',
      guardian_phone: typeof body.guardianPhone === 'string' ? body.guardianPhone.trim() : '',
      whatsapp_number: typeof body.whatsappNumber === 'string' ? body.whatsappNumber.trim() : '',
      guardian_email:
        typeof body.guardianEmail === 'string' && body.guardianEmail.trim()
          ? body.guardianEmail.trim()
          : null,
      cnic_masked: cnicMasked,
      cnic_hash: cnicHash,
      requested_program:
        typeof body.requestedProgram === 'string' ? body.requestedProgram.trim() : '',
      experience_level:
        typeof body.previousExperience === 'string' ? body.previousExperience.trim() : '',
      preferred_batch: typeof body.preferredBatch === 'string' ? body.preferredBatch.trim() : '',
      additional_message:
        typeof body.additionalMessage === 'string' && body.additionalMessage.trim()
          ? body.additionalMessage.trim()
          : null,
      guardian_consent: Boolean(body.guardianConsent),
      privacy_consent: Boolean(body.privacyConsent),
      photography_consent: Boolean(body.photographyConsent),
      status: 'pending',
    };

    try {
      const rpcResponse = await fetch(`${config.url}/rest/v1/rpc/submit_public_admission`, {
        method: 'POST',
        headers: getServerSupabaseHeaders(config.anonKey),
        body: JSON.stringify({
          p_payload: payload,
          p_ts: ts,
          p_ip_hash: ipHash,
          p_sig: sig,
        }),
      });

      const responseData = (await rpcResponse.json().catch(() => null)) as
        | Record<string, unknown>
        | Record<string, unknown>[]
        | null;

      if (!rpcResponse.ok) {
        const errObj =
          responseData && !Array.isArray(responseData) ? responseData : ({} as Record<string, unknown>);
        const code = typeof errObj.code === 'string' ? errObj.code.toUpperCase() : '';
        const msg =
          typeof errObj.message === 'string'
            ? errObj.message
            : 'Unable to submit registration right now.';
        const lowerMsg = msg.toLowerCase();
        const schemaMissingHint =
          code === 'PGRST202' ||
          code === '42883' ||
          code === 'PGRST204' ||
          code === '42703' ||
          lowerMsg.includes('does not exist') ||
          lowerMsg.includes('could not find');
        const rateLimited = code === 'P0001' || lowerMsg.includes('too many registration submissions');
        const gatewayAuthError = code === '42501';

        const httpStatus = rateLimited ? 429 : schemaMissingHint || gatewayAuthError ? 503 : 400;
        console.error(
          `[Admissions Submit] RPC error — HTTP ${httpStatus}, Supabase HTTP ${rpcResponse.status}, code=${code || 'none'}`,
        );

        res.status(httpStatus).json({
          ok: false,
          rateLimited,
          schemaMissingHint: schemaMissingHint || gatewayAuthError,
          error: schemaMissingHint
            ? 'Admissions CNIC & tracking code database migration has not been applied yet. Review and apply admissions_cnic_tracking_migration.sql.'
            : gatewayAuthError
              ? 'Admissions gateway secret verification failed. Ensure admissions_gateway_secret is configured in Supabase Vault (or private.admissions_gateway_secrets) and matches ADMISSIONS_GATEWAY_SECRET.'
              : msg,
        });
        return;
      }

      const row = Array.isArray(responseData) ? responseData[0] : responseData;
      const trackingCode =
        row && typeof row.tracking_code === 'string' ? row.tracking_code.trim().toUpperCase() : '';

      if (!row || !/^[A-Z][0-9][A-Z][0-9]$/.test(trackingCode)) {
        console.error('[Admissions Submit] HTTP 503 — RPC succeeded without tracking_code');
        res.status(503).json({
          ok: false,
          schemaMissingHint: true,
          error:
            'Registration did not return a private tracking code. Ensure admissions_cnic_tracking_migration.sql has been applied.',
        });
        return;
      }

      res.status(201).json({
        ok: true,
        trackingCode,
        status: typeof row.status === 'string' ? row.status : 'pending',
        createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
      });
    } catch {
      console.error('[Admissions Submit] HTTP 502 — upstream fetch to Supabase RPC failed');
      res.status(502).json({
        ok: false,
        error: 'Unable to reach registration service. Please try again shortly.',
      });
    }
  });

  app.post('/api/admissions/track', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    const now = Date.now();
    pruneExpiredRateEntries(now);

    const config = getPublicSupabaseConfig();
    if (!config.configured || !config.url || !config.anonKey) {
      res.status(503).json({
        ok: false,
        error: config.error || 'Supabase is not configured on the server.',
      });
      return;
    }

    const secrets = getAdmissionsServerSecrets();
    if (!secrets.configured || !secrets.cnicHmacSecret || !secrets.gatewaySecret) {
      res.status(503).json({
        ok: false,
        error: secrets.error || 'Admissions security secrets are not configured on the server.',
      });
      return;
    }

    const ipHash = getClientIpHash(req, secrets.gatewaySecret);
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const normalizedCnic = isValidRawCnicInput(body.cnic);
    const normalizedCode = normalizeTrackingCodeInput(body.trackingCode);

    const cnicHash = normalizedCnic
      ? hmacSha256Hex(secrets.cnicHmacSecret, `cnic:v1:${normalizedCnic}`)
      : null;
    const rateKeys = cnicHash ? [`ip:${ipHash}`, `cnic:${cnicHash}`] : [`ip:${ipHash}`];

    const activeBlock = getActiveBlockRemainingSeconds(rateKeys, now);
    if (activeBlock > 0) {
      res.setHeader('Retry-After', String(activeBlock));
      res.status(429).json({
        ok: false,
        rateLimited: true,
        retryAfterSeconds: activeBlock,
        error: `Too many verification attempts. Please wait ${activeBlock} seconds before trying again.`,
      });
      return;
    }

    if (!normalizedCnic || !cnicHash || !normalizedCode) {
      const penalty = recordLookupFailure([`ip:${ipHash}`], now);
      await sleepMs(penalty.delayMs);
      if (penalty.blockedSeconds > 0) {
        res.setHeader('Retry-After', String(penalty.blockedSeconds));
        res.status(429).json({
          ok: false,
          rateLimited: true,
          retryAfterSeconds: penalty.blockedSeconds,
          error: `Too many verification attempts. Please wait ${penalty.blockedSeconds} seconds before trying again.`,
        });
        return;
      }
      res.status(400).json({
        ok: false,
        error: 'Please enter a valid 13-digit CNIC and 4-character tracking code (e.g., A7K3).',
      });
      return;
    }

    const ts = Math.floor(now / 1000);
    const sig = hmacSha256Hex(
      secrets.gatewaySecret,
      `track:v1:${ts}:${ipHash}:${cnicHash}:${normalizedCode}`,
    );

    try {
      const rpcResponse = await fetch(`${config.url}/rest/v1/rpc/lookup_application_status`, {
        method: 'POST',
        headers: getServerSupabaseHeaders(config.anonKey),
        body: JSON.stringify({
          p_cnic_hash: cnicHash,
          p_tracking_code: normalizedCode,
          p_ts: ts,
          p_ip_hash: ipHash,
          p_sig: sig,
        }),
      });

      const responseData = (await rpcResponse.json().catch(() => null)) as
        | Record<string, unknown>
        | Record<string, unknown>[]
        | null;

      if (!rpcResponse.ok) {
        const errObj =
          responseData && !Array.isArray(responseData) ? responseData : ({} as Record<string, unknown>);
        const code = typeof errObj.code === 'string' ? errObj.code.toUpperCase() : '';
        const msg =
          typeof errObj.message === 'string'
            ? errObj.message
            : 'Unable to verify application status right now.';
        const lowerMsg = msg.toLowerCase();
        const schemaMissingHint =
          code === 'PGRST202' ||
          code === '42883' ||
          code === 'PGRST204' ||
          lowerMsg.includes('does not exist') ||
          lowerMsg.includes('could not find');
        const gatewayAuthError = code === '42501';

        const httpStatus = schemaMissingHint || gatewayAuthError ? 503 : 500;
        console.error(
          `[Admissions Track] RPC error — HTTP ${httpStatus}, Supabase HTTP ${rpcResponse.status}, code=${code || 'none'}`,
        );

        res.status(httpStatus).json({
          ok: false,
          schemaMissingHint: schemaMissingHint || gatewayAuthError,
          error: schemaMissingHint
            ? 'Application status tracking requires applying admissions_cnic_tracking_migration.sql in Supabase.'
            : gatewayAuthError
              ? 'Admissions gateway secret verification failed. Ensure admissions_gateway_secret is configured in Supabase Vault (or private.admissions_gateway_secrets) and matches ADMISSIONS_GATEWAY_SECRET.'
              : 'Unable to verify application status right now.',
        });
        return;
      }

      const row = Array.isArray(responseData) ? responseData[0] : responseData;
      if (row && row.rate_limited === true) {
        const retryAfter =
          typeof row.retry_after_seconds === 'number' && row.retry_after_seconds > 0
            ? Math.ceil(row.retry_after_seconds)
            : 60;
        res.setHeader('Retry-After', String(retryAfter));
        res.status(429).json({
          ok: false,
          rateLimited: true,
          retryAfterSeconds: retryAfter,
          error: `Too many verification attempts. Please wait ${retryAfter} seconds before trying again.`,
        });
        return;
      }

      if (row && row.found === true && typeof row.status === 'string') {
        for (const k of rateKeys) {
          lookupRateStore.delete(k);
        }
        res.status(200).json({
          ok: true,
          found: true,
          status: row.status,
          createdAt: typeof row.created_at === 'string' ? row.created_at : null,
        });
        return;
      }

      const penalty = recordLookupFailure(rateKeys, Date.now());
      await sleepMs(penalty.delayMs);
      if (penalty.blockedSeconds > 0) {
        res.setHeader('Retry-After', String(penalty.blockedSeconds));
        res.status(429).json({
          ok: false,
          rateLimited: true,
          retryAfterSeconds: penalty.blockedSeconds,
          error: `Too many verification attempts. Please wait ${penalty.blockedSeconds} seconds before trying again.`,
        });
        return;
      }

      res.status(200).json({
        ok: true,
        found: false,
      });
    } catch {
      console.error('[Admissions Track] HTTP 502 — upstream fetch to Supabase RPC failed');
      res.status(502).json({
        ok: false,
        error: 'Unable to reach application tracking service. Please try again shortly.',
      });
    }
  });

  app.use('/api/admissions', (err: unknown, _req: Request, res: Response, next: (e?: unknown) => void) => {
    if (!err) {
      next();
      return;
    }
    const status =
      typeof (err as { status?: unknown })?.status === 'number'
        ? (err as { status: number }).status
        : 400;
    console.error(`[Admissions API] Middleware error — HTTP ${status}`);
    res.status(status).json({
      ok: false,
      error:
        status === 413
          ? 'Submitted application payload is too large.'
          : 'Invalid admissions request payload.',
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.join(distDir, 'index.html');

    app.use(express.static(distDir, { index: false }));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      if (fs.existsSync(indexHtml)) {
        let html = fs.readFileSync(indexHtml, 'utf8');
        const publicSiteUrl = getPublicSiteUrl();
        if (publicSiteUrl) {
          const canonicalUrl = new URL(req.path, `${publicSiteUrl}/`).toString();
          html = upsertCanonicalLink(html, canonicalUrl);
          html = upsertHeadMeta(html, 'property', 'og:url', canonicalUrl);
          html = upsertHeadMeta(html, 'property', 'og:image', `${publicSiteUrl}/social-preview.jpg`);
          html = upsertHeadMeta(html, 'name', 'twitter:image', `${publicSiteUrl}/social-preview.jpg`);
        }

        const verificationToken = process.env.VITE_GOOGLE_SITE_VERIFICATION?.trim();
        if (verificationToken && /^[a-zA-Z0-9_-]+$/.test(verificationToken)) {
          html = upsertHeadMeta(html, 'name', 'google-site-verification', verificationToken);
        }
        res.status(isKnownAppPath(req.path) ? 200 : 404).type('html').send(html);
        return;
      }
      res.status(404).send('Build output not found. Run npm run build first.');
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`SK Tape Ball Academy server listening on http://${HOST}:${PORT}`);
  });
}

void startServer();
