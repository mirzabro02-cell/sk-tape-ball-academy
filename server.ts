import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
  app.disable('x-powered-by');

  app.get('/api/supabase-config', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json(getPublicSupabaseConfig());
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const config = getPublicSupabaseConfig();
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json({ ok: true, supabaseConfigured: config.configured });
  });

  const isProduction = process.env.NODE_ENV === 'production';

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

    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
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
