/*
# Storage bucket for recipe photos

1. Changes
- Creates a private storage bucket `recipe-photos` for user-uploaded compressed photos.
- Storage policies: authenticated users may upload, read, update, delete objects only inside
  their own folder (path prefix auth.uid()/...), enforcing per-user privacy at storage level.

2. Security
- RLS-style storage policies scoped to authenticated, folder = user id prefix.
*/

INSERT INTO storage.buckets (id, name, public)
VALUES ('recipe-photos', 'recipe-photos', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "auth users can upload own photos" ON storage.objects;
CREATE POLICY "auth users can upload own photos"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'recipe-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "auth users can read own photos" ON storage.objects;
CREATE POLICY "auth users can read own photos"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'recipe-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "auth users can update own photos" ON storage.objects;
CREATE POLICY "auth users can update own photos"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'recipe-photos' AND (storage.foldername(name))[1] = auth.uid()::text)
WITH CHECK (bucket_id = 'recipe-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "auth users can delete own photos" ON storage.objects;
CREATE POLICY "auth users can delete own photos"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'recipe-photos' AND (storage.foldername(name))[1] = auth.uid()::text);