import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { rateLimit } from '@/lib/rate-limit';

const schema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().max(30).optional(),
  subject: z.string().max(120).optional(),
  message: z.string().min(10).max(2000),
  website: z.string().optional(),
});

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = rateLimit(`contact:${ip}`, 5, 60_000);
  if (!rl.ok) return NextResponse.json({ error: 'Too many requests. Try again later.' }, { status: 429 });
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 400 });
  if (parsed.data.website) return NextResponse.json({ ok: true });
  try {
    if (process.env.DATABASE_URL && prisma) {
      await prisma.contactInquiry.create({ data: { name: parsed.data.name, email: parsed.data.email, phone: parsed.data.phone, subject: parsed.data.subject, message: parsed.data.message } });
    }
  } catch { return NextResponse.json({ error: 'Failed to save inquiry' }, { status: 500 }); }
  return NextResponse.json({ ok: true });
}
