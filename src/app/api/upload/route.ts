import { NextResponse } from 'next/server';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { r2Client } from '@/lib/r2';

export async function POST(req: Request) {
  const client = r2Client();
  const bucket = process.env.R2_BUCKET_NAME;
  if (!client || !bucket) {
    return NextResponse.json({ error: 'R2 storage is not configured.' }, { status: 503 });
  }

  let body: { filename?: string; contentType?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const filename = (body.filename || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');
  const contentType = body.contentType || 'application/octet-stream';
  const key = `uploads/${Date.now()}-${filename}`;

  const url = await getSignedUrl(
    client,
    new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType }),
    { expiresIn: 300 }
  );

  return NextResponse.json({
    uploadUrl: url,
    key,
    publicUrl: process.env.R2_PUBLIC_BASE_URL ? `${process.env.R2_PUBLIC_BASE_URL.replace(/\/$/, '')}/${key}` : null,
  });
}
