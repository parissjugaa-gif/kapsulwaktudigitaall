/*
# Public capsule cover images bucket

1. Purpose
Capsule covers are chosen by creators and shown on the shared countdown /
Memory Wall to every member, so they live in a separate PUBLIC storage bucket
(`capsule-covers`), distinct from the private `letter-media` bucket which holds
letter photographs (owner-only, never public).

2. Changes
- Creates the `capsule-covers` bucket (public read).
- Storage policy: any authenticated user may upload into their own user-id
  folder; anyone may view since covers are shared capsule imagery.
*/

INSERT INTO storage.buckets (id, name, public)
VALUES ('capsule-covers', 'capsule-covers', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Users upload covers to own folder" ON storage.objects;
CREATE POLICY "Users upload covers to own folder" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'capsule-covers'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Anyone can view capsule covers" ON storage.objects;
CREATE POLICY "Anyone can view capsule covers" ON storage.objects
FOR SELECT TO anon, authenticated
USING (bucket_id = 'capsule-covers');
