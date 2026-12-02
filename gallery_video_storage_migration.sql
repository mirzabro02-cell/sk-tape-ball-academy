-- Review and run in Supabase SQL Editor before uploading gallery video files.
-- Adds common video MIME types to academy-media while preserving its current
-- image MIME types and existing file-size limit. This does not change storage policies.

UPDATE storage.buckets AS b
SET allowed_mime_types = (
  SELECT array_agg(DISTINCT types.mime_type ORDER BY types.mime_type)
  FROM unnest(
    COALESCE(b.allowed_mime_types, ARRAY[]::text[])
    || ARRAY[
      'image/jpeg',
      'image/png',
      'image/webp',
      'video/mp4',
      'video/webm',
      'video/quicktime',
      'video/ogg'
    ]::text[]
  ) AS types(mime_type)
)
WHERE b.id = 'academy-media';
