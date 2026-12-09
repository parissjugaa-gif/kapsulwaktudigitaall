/*
# Voice notes, Memory Wall photos, and reactions

1. Purpose
- Lets participants attach short VOICE NOTES to their letters (stored in the
  private letter-media bucket, owner-only like the letter text).
- Lets participants CONSENT to sharing their letter photographs on the Memory
  Wall after the capsule opens (separate from name consent; audio is never shared).
- Adds Memory Wall REACTIONS: after opening, members can leave one of each
  curated emoji on the shared wall.

2. Modified tables
- `capsule_members` + `public_photos_consent` (bool, default false).
- `letter_media` + `media_type` ('image' | 'audio', default 'image').

3. New tables
- `memory_wall_reactions` — one reaction per member per emoji per capsule,
  unique(capsule_id, user_id, emoji).

4. Security
- RLS on memory_wall_reactions: members of the capsule, only after the capsule's
  opening moment (server clock), insert/delete restricted to own rows.
- letter_media: a new SELECT policy lets members VIEW (and sign URLs for) only
  IMAGE media of participants who consented to photo sharing, after opening.
  Audio remains strictly owner-only.
- Storage policy mirrors the photo-sharing rule for signed URL creation.
- join_capsule gains a photo-consent parameter; memory_wall_photos RPC returns
  consenting participants' photo paths (never letter text, never audio).
*/

ALTER TABLE public.capsule_members
  ADD COLUMN IF NOT EXISTS public_photos_consent boolean NOT NULL DEFAULT false;

ALTER TABLE public.letter_media
  ADD COLUMN IF NOT EXISTS media_type text NOT NULL DEFAULT 'image'
  CHECK (media_type IN ('image', 'audio'));

CREATE TABLE IF NOT EXISTS public.memory_wall_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capsule_id uuid NOT NULL REFERENCES public.capsules(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  emoji text NOT NULL CHECK (emoji IN ('✨','💛','🌟','🕯️','🕊️','🤍','🌿','⭐')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (capsule_id, user_id, emoji)
);

CREATE INDEX IF NOT EXISTS idx_wall_reactions_capsule ON public.memory_wall_reactions(capsule_id);

ALTER TABLE public.memory_wall_reactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members read reactions after opening" ON public.memory_wall_reactions;
CREATE POLICY "Members read reactions after opening" ON public.memory_wall_reactions
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.capsules c
    WHERE c.id = capsule_id AND c.opening_at <= now()
  )
  AND EXISTS (
    SELECT 1 FROM public.capsule_members m
    WHERE m.capsule_id = capsule_id AND m.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Members add own reactions after opening" ON public.memory_wall_reactions;
CREATE POLICY "Members add own reactions after opening" ON public.memory_wall_reactions
FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (
    SELECT 1 FROM public.capsules c
    WHERE c.id = capsule_id AND c.opening_at <= now()
  )
  AND EXISTS (
    SELECT 1 FROM public.capsule_members m
    WHERE m.capsule_id = capsule_id AND m.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Members remove own reactions" ON public.memory_wall_reactions;
CREATE POLICY "Members remove own reactions" ON public.memory_wall_reactions
FOR DELETE TO authenticated
USING (auth.uid() = user_id);

GRANT SELECT, INSERT, DELETE ON public.memory_wall_reactions TO authenticated;

-- Members may view consenting participants' shared photos after opening (images only).
DROP POLICY IF EXISTS "Members view shared wall photos" ON public.letter_media;
CREATE POLICY "Members view shared wall photos" ON public.letter_media
FOR SELECT TO authenticated
USING (
  media_type = 'image'
  AND EXISTS (
    SELECT 1
    FROM public.private_letters l
    JOIN public.capsules c ON c.id = l.capsule_id
    JOIN public.capsule_members owner_m ON owner_m.capsule_id = c.id AND owner_m.user_id = l.user_id
    JOIN public.capsule_members me ON me.capsule_id = c.id AND me.user_id = auth.uid()
    WHERE l.id = letter_id
      AND owner_m.public_name_consent = true
      AND owner_m.public_photos_consent = true
      AND c.opening_at <= now()
  )
);

-- Photos shared to the wall can be turned into signed URLs by members.
DROP POLICY IF EXISTS "Members sign shared wall photos" ON storage.objects;
CREATE POLICY "Members sign shared wall photos" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'letter-media'
  AND EXISTS (
    SELECT 1
    FROM public.letter_media lm
    JOIN public.private_letters l ON l.id = lm.letter_id
    JOIN public.capsules c ON c.id = l.capsule_id
    JOIN public.capsule_members owner_m ON owner_m.capsule_id = c.id AND owner_m.user_id = l.user_id
    JOIN public.capsule_members me ON me.capsule_id = c.id AND me.user_id = auth.uid()
    WHERE lm.storage_path = name
      AND lm.media_type = 'image'
      AND owner_m.public_name_consent = true
      AND owner_m.public_photos_consent = true
      AND c.opening_at <= now()
  )
);

-- join_capsule: adds photo consent parameter.
DROP FUNCTION IF EXISTS public.join_capsule(text, text, boolean, boolean, boolean);
CREATE OR REPLACE FUNCTION public.join_capsule(
  p_code text,
  p_display_name text,
  p_public_name_consent boolean,
  p_email_consent boolean,
  p_whatsapp_consent boolean,
  p_public_photos_consent boolean DEFAULT false
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_capsule_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to join a capsule.';
  END IF;

  SELECT c.id INTO v_capsule_id
  FROM public.capsules c
  JOIN public.invitations i ON i.capsule_id = c.id
  WHERE i.invitation_code = p_code AND i.is_active
    AND (i.expires_at IS NULL OR i.expires_at > now());

  IF v_capsule_id IS NULL THEN
    RAISE EXCEPTION 'This invitation is not valid.';
  END IF;

  INSERT INTO public.capsule_members
    (capsule_id, user_id, display_name, public_name_consent, email_notification_consent, whatsapp_notification_consent, public_photos_consent)
  VALUES
    (v_capsule_id, auth.uid(), p_display_name, p_public_name_consent, p_email_consent, p_whatsapp_consent, p_public_photos_consent)
  ON CONFLICT (capsule_id, user_id) DO UPDATE
    SET display_name = EXCLUDED.display_name,
        public_name_consent = EXCLUDED.public_name_consent,
        email_notification_consent = EXCLUDED.email_notification_consent,
        whatsapp_notification_consent = EXCLUDED.whatsapp_notification_consent,
        public_photos_consent = EXCLUDED.public_photos_consent;

  INSERT INTO public.private_letters (capsule_id, user_id)
  VALUES (v_capsule_id, auth.uid())
  ON CONFLICT DO NOTHING;

  RETURN v_capsule_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.join_capsule(text, text, boolean, boolean, boolean, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_capsule(text, text, boolean, boolean, boolean, boolean) TO authenticated;

-- Photos on the wall: consenting participants' images, after opening, members only.
CREATE OR REPLACE FUNCTION public.memory_wall_photos(p_capsule_id uuid)
RETURNS TABLE (media_id uuid, storage_path text, participant_name text)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT lm.id, lm.storage_path, m.display_name
  FROM public.letter_media lm
  JOIN public.private_letters l ON l.id = lm.letter_id
  JOIN public.capsule_members m ON m.capsule_id = l.capsule_id AND m.user_id = l.user_id
  WHERE l.capsule_id = p_capsule_id
    AND lm.media_type = 'image'
    AND m.public_name_consent = true
    AND m.public_photos_consent = true
    AND EXISTS (
      SELECT 1 FROM public.capsules c
      WHERE c.id = p_capsule_id AND c.opening_at <= now()
    )
    AND EXISTS (
      SELECT 1 FROM public.capsule_members me
      WHERE me.capsule_id = p_capsule_id AND me.user_id = auth.uid()
    );
$$;

REVOKE EXECUTE ON FUNCTION public.memory_wall_photos(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.memory_wall_photos(uuid) TO authenticated;
