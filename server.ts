import dotenv from 'dotenv';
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
  /^\/sk-portal(?:\/(?:login|students|coaches|programs|batches|schedules|schedule|admissions|fees|attendance|matches|achievements|gallery|testimonials|blog|website-content|reports|maintenance|settings))?\/?$/,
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
    } else if (isProduction && publicSiteUrl) {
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

  app.get('/api/health', (_req: Request, res: Response) => {
    const config = getPublicSupabaseConfig();
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json({ ok: true, supabaseConfigured: config.configured });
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
