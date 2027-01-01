import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { rateLimit } from '@/lib/rate-limit';

const schema = z.object({
  fullName: z.string().min(2).max(100),
  parentName: z.string().max(100).optional(),
  age: z.coerce.number().min(4).max(60).optional(),
  phone: z.string().min(7).max(30),
  email: z.string().email().optional().or(z.literal('')),
  program: z.string().min(1).max(100),
  message: z.string().max(2000).optional(),
  consent: z.literal(true),
  website: z.string().optional(),
});

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = rateLimit(`admissions:${ip}`, 5, 60_000);
  if (!rl.ok) return NextResponse.json({ error: 'Too many requests. Try again later.' }, { status: 429 });
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 400 });
  if (parsed.data.website) return NextResponse.json({ ok: true });
  try {
    if (process.env.DATABASE_URL && prisma) {
      await prisma.admissionInquiry.create({ data: { fullName: parsed.data.fullName, parentName: parsed.data.parentName, age: parsed.data.age, phone: parsed.data.phone, email: parsed.data.email || null, program: parsed.data.program, message: parsed.data.message, consent: true } });
    }
  } catch { return NextResponse.json({ error: 'Failed to save inquiry' }, { status: 500 }); }
  return NextResponse.json({ ok: true });
}
