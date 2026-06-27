-- Setup Supabase Storage bucket for file uploads
-- This migration creates the 'zorah-files' bucket and sets up RLS policies

-- Create the storage bucket if it doesn't exist
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'zorah-files',
  'zorah-files',
  false,  -- Private bucket (requires signed URLs)
  52428800,  -- 50MB limit
  ARRAY[
    'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain', 'text/csv', 'text/markdown', 'application/json',
    'application/zip', 'application/x-rar-compressed', 'application/x-7z-compressed'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Enable RLS on storage.objects (if not already enabled)
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can read tenant files" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload tenant files" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete tenant files" ON storage.objects;

-- RLS Policy: Allow authenticated users to read files in zorah-files bucket
-- Note: Service role key bypasses RLS, but we add policies for defense-in-depth
CREATE POLICY "Users can read tenant files"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'zorah-files');

-- RLS Policy: Allow authenticated users to upload to zorah-files bucket
CREATE POLICY "Users can upload tenant files"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'zorah-files');

-- RLS Policy: Allow authenticated users to delete from zorah-files bucket
CREATE POLICY "Users can delete tenant files"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'zorah-files');
