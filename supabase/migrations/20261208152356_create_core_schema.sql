/*
# Five Years From Now — core schema

1. Purpose
Creates the full relational foundation for the digital time capsule app:
profiles, capsules, membership, invitations, private letters, letter media,
reflections, notification preferences, notification logs, and audit logs.

2. New Tables
- `profiles`           — public profile for each auth user (display_name, email, is_admin).
- `capsules`           — a group time capsule (owner, title, opening_at, timezone, status, invitation_code).
- `capsule_members`    — membership rows with display name, submission status, consent flags.
- `invitations`        — invitation codes with expiry and active flag.
- `private_letters`    — letter content. STRICTLY owner-only, and only readable after the capsule opens.
- `letter_media`       — private storage paths for photos attached to a letter.
- `reflections`        — five-year reflections written after opening.
- `notification_preferences` — per-user email/WhatsApp settings and consent.
- `notification_logs`  — delivery log with idempotency keys (server/edge-function only).
- `audit_logs`         — security-relevant events (server only).

3. Security (RLS)
- RLS enabled on every table.
- private_letters: owner-only, AND the capsule's opening_at must have passed (checked in
  the policy with the database clock — browser clock manipulation cannot bypass this).
- capsule_members: you can read your own row; after opening, members can read rows of
  consenting participants (first-name display only). You can leave (delete) your own
  membership before you seal a letter.
- capsules: readable only by members. Owners can update before sealing; opening_at is
  frozen once any letter is sealed (trigger).
- notification_logs / audit_logs: no client access at all (service role only).
- Sensitive helper functions are SECURITY DEFINER with EXECUTE revoked from PUBLIC.

4. Notes
- A trigger creates a profile row automatically for every new auth user.
- A trigger auto-adds the capsule creator as the first member and generates the
  invitation code + invitation row.
- A private storage bucket `letter-media` is created for letter photos.
*/

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  is_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.capsules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  description text NOT NULL DEFAULT '',
  invitation_code text NOT NULL UNIQUE DEFAULT 'FYFN-' || upper(encode(gen_random_bytes(6), 'hex')),
  created_at timestamptz NOT NULL DEFAULT now(),
  opening_at timestamptz NOT NULL,
  timezone text NOT NULL DEFAULT 'Asia/Jakarta',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'locked')),
  cover_image_path text
);

CREATE TABLE IF NOT EXISTS public.capsule_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capsule_id uuid NOT NULL REFERENCES public.capsules(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  joined_at timestamptz NOT NULL DEFAULT now(),
  submission_status text NOT NULL DEFAULT 'draft' CHECK (submission_status IN ('draft', 'sealed')),
  public_name_consent boolean NOT NULL DEFAULT false,
  email_notification_consent boolean NOT NULL DEFAULT false,
  whatsapp_notification_consent boolean NOT NULL DEFAULT false,
  UNIQUE (capsule_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capsule_id uuid NOT NULL REFERENCES public.capsules(id) ON DELETE CASCADE,
  invitation_code text NOT NULL UNIQUE,
  expires_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.private_letters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capsule_id uuid NOT NULL REFERENCES public.capsules(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  letter_content text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  sealed_at timestamptz,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sealed')),
  UNIQUE (capsule_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.letter_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  letter_id uuid NOT NULL REFERENCES public.private_letters(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.reflections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capsule_id uuid NOT NULL REFERENCES public.capsules(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  content text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (capsule_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL DEFAULT '',
  phone_number text NOT NULL DEFAULT '',
  email_enabled boolean NOT NULL DEFAULT true,
  whatsapp_enabled boolean NOT NULL DEFAULT false,
  UNIQUE (user_id)
);

CREATE TABLE IF NOT EXISTS public.notification_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capsule_id uuid REFERENCES public.capsules(id) ON DELETE SET NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  channel text NOT NULL CHECK (channel IN ('email', 'whatsapp')),
  event_type text NOT NULL,
  delivery_status text NOT NULL DEFAULT 'pending' CHECK (delivery_status IN ('pending', 'sent', 'failed')),
  idempotency_key text NOT NULL UNIQUE,
  sent_at timestamptz,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  resource_type text NOT NULL DEFAULT '',
  resource_id text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_capsules_owner ON public.capsules(owner_id);
CREATE INDEX IF NOT EXISTS idx_capsules_opening ON public.capsules(opening_at);
CREATE INDEX IF NOT EXISTS idx_capsule_members_capsule ON public.capsule_members(capsule_id);
CREATE INDEX IF NOT EXISTS idx_capsule_members_user ON public.capsule_members(user_id);
CREATE INDEX IF NOT EXISTS idx_invitations_code ON public.invitations(invitation_code);
CREATE INDEX IF NOT EXISTS idx_private_letters_capsule ON public.private_letters(capsule_id);
CREATE INDEX IF NOT EXISTS idx_letter_media_letter ON public.letter_media(letter_id);
CREATE INDEX IF NOT EXISTS idx_reflections_user ON public.reflections(user_id);
CREATE INDEX IF NOT EXISTS idx_notification_logs_capsule ON public.notification_logs(capsule_id);

-- ---------- helpers: auto profile on signup ----------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, email)
  VALUES (
    NEW.id,
    coalesce(NEW.raw_user_meta_data ->> 'display_name', split_part(NEW.email, '@', 1)),
    coalesce(NEW.email, '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ---------- helpers: capsule creation adds owner as first member ----------
CREATE OR REPLACE FUNCTION public.handle_new_capsule()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_display_name text;
BEGIN
  SELECT coalesce(NULLIF(p.display_name, ''), split_part(p.email, '@', 1))
    INTO v_display_name
  FROM public.profiles p WHERE p.id = NEW.owner_id;

  INSERT INTO public.capsule_members (capsule_id, user_id, display_name)
  VALUES (NEW.id, NEW.owner_id, coalesce(v_display_name, 'Creator'));

  INSERT INTO public.invitations (capsule_id, invitation_code)
  VALUES (NEW.id, NEW.invitation_code);

  INSERT INTO public.private_letters (capsule_id, user_id)
  VALUES (NEW.id, NEW.owner_id)
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_capsule_created ON public.capsules;
CREATE TRIGGER on_capsule_created
AFTER INSERT ON public.capsules
FOR EACH ROW EXECUTE FUNCTION public.handle_new_capsule();

-- ---------- helper: freeze opening date once letters are sealed ----------
CREATE OR REPLACE FUNCTION public.guard_opening_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.opening_at <> OLD.opening_at THEN
    IF EXISTS (SELECT 1 FROM public.private_letters WHERE capsule_id = NEW.id AND status = 'sealed') THEN
      RAISE EXCEPTION 'The opening date can no longer be changed because letters are already sealed.';
    END IF;
    INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id)
    VALUES (auth.uid(), 'capsule.opening_changed', 'capsule', NEW.id::text);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_capsule_opening_change ON public.capsules;
CREATE TRIGGER on_capsule_opening_change
BEFORE UPDATE ON public.capsules
FOR EACH ROW EXECUTE FUNCTION public.guard_opening_change();

-- ---------- secure RPCs ----------
-- Server clock (source of truth for the countdown).
CREATE OR REPLACE FUNCTION public.server_now()
RETURNS timestamptz
LANGUAGE sql
STABLE
AS $$
  SELECT now();
$$;

-- Resolve an invitation code into limited public info (never member identities).
CREATE OR REPLACE FUNCTION public.resolve_invitation(p_code text)
RETURNS TABLE (
  capsule_id uuid,
  title text,
  description text,
  creator_name text,
  opening_at timestamptz,
  timezone text,
  participant_count bigint,
  is_active boolean
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT c.id, c.title, c.description,
         (SELECT coalesce(NULLIF(p.display_name, ''), split_part(p.email, '@', 1))
            FROM public.profiles p WHERE p.id = c.owner_id),
         c.opening_at, c.timezone,
         (SELECT count(*) FROM public.capsule_members m WHERE m.capsule_id = c.id),
         i.is_active
  FROM public.capsules c
  JOIN public.invitations i ON i.capsule_id = c.id
  WHERE i.invitation_code = p_code AND i.is_active;
$$;

-- Join a capsule through a valid invitation.
CREATE OR REPLACE FUNCTION public.join_capsule(
  p_code text,
  p_display_name text,
  p_public_name_consent boolean,
  p_email_consent boolean,
  p_whatsapp_consent boolean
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
    (capsule_id, user_id, display_name, public_name_consent, email_notification_consent, whatsapp_notification_consent)
  VALUES
    (v_capsule_id, auth.uid(), p_display_name, p_public_name_consent, p_email_consent, p_whatsapp_consent)
  ON CONFLICT (capsule_id, user_id) DO UPDATE
    SET display_name = EXCLUDED.display_name,
        public_name_consent = EXCLUDED.public_name_consent,
        email_notification_consent = EXCLUDED.email_notification_consent,
        whatsapp_notification_consent = EXCLUDED.whatsapp_notification_consent;

  INSERT INTO public.private_letters (capsule_id, user_id)
  VALUES (v_capsule_id, auth.uid())
  ON CONFLICT DO NOTHING;

  RETURN v_capsule_id;
END;
$$;

-- Aggregate stats for a capsule (members only). Never exposes identities.
CREATE OR REPLACE FUNCTION public.capsule_stats(p_capsule_id uuid)
RETURNS TABLE (participant_count bigint, sealed_count bigint)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT
    (SELECT count(*) FROM public.capsule_members m WHERE m.capsule_id = p_capsule_id),
    (SELECT count(*) FROM public.capsule_members m
      WHERE m.capsule_id = p_capsule_id AND m.submission_status = 'sealed')
  WHERE EXISTS (
    SELECT 1 FROM public.capsule_members me
    WHERE me.capsule_id = p_capsule_id AND me.user_id = auth.uid()
  );
$$;

-- Creator-only roster: display name + submission status, never letter content.
CREATE OR REPLACE FUNCTION public.capsule_roster(p_capsule_id uuid)
RETURNS TABLE (
  member_id uuid,
  display_name text,
  joined_at timestamptz,
  submission_status text,
  public_name_consent boolean
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT m.id, m.display_name, m.joined_at, m.submission_status, m.public_name_consent
  FROM public.capsule_members m
  WHERE m.capsule_id = p_capsule_id
    AND EXISTS (
      SELECT 1 FROM public.capsules c
      WHERE c.id = p_capsule_id AND c.owner_id = auth.uid()
    );
$$;

REVOKE EXECUTE ON FUNCTION public.resolve_invitation(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.join_capsule(text, text, boolean, boolean, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.capsule_stats(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.capsule_roster(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.server_now() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_invitation(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_capsule(text, text, boolean, boolean, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.capsule_stats(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.capsule_roster(uuid) TO authenticated;

-- ---------- RLS ----------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capsules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capsule_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.private_letters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.letter_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reflections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- profiles
DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
CREATE POLICY "Users can read own profile" ON public.profiles
FOR SELECT TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles
FOR UPDATE TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id AND is_admin = (SELECT is_admin FROM public.profiles WHERE id = auth.uid()));

-- capsules: members can read; owners can update their own
DROP POLICY IF EXISTS "Members can read their capsules" ON public.capsules;
CREATE POLICY "Members can read their capsules" ON public.capsules
FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.capsule_members m
  WHERE m.capsule_id = id AND m.user_id = auth.uid()
));

DROP POLICY IF EXISTS "Users can create capsules" ON public.capsules;
CREATE POLICY "Users can create capsules" ON public.capsules
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Owners can update their capsules" ON public.capsules;
CREATE POLICY "Owners can update their capsules" ON public.capsules
FOR UPDATE TO authenticated
USING (auth.uid() = owner_id)
WITH CHECK (auth.uid() = owner_id);

-- capsule_members
DROP POLICY IF EXISTS "Members can read own membership" ON public.capsule_members;
CREATE POLICY "Members can read own membership" ON public.capsule_members
FOR SELECT TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Consented names revealed after opening" ON public.capsule_members;
CREATE POLICY "Consented names revealed after opening" ON public.capsule_members
FOR SELECT TO authenticated
USING (
  public_name_consent = true
  AND EXISTS (
    SELECT 1 FROM public.capsules c
    WHERE c.id = capsule_id AND c.opening_at <= now()
  )
  AND EXISTS (
    SELECT 1 FROM public.capsule_members me
    WHERE me.capsule_id = capsule_id AND me.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Members can join via service function" ON public.capsule_members;
CREATE POLICY "Members can join via service function" ON public.capsule_members
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Members can update own membership" ON public.capsule_members;
CREATE POLICY "Members can update own membership" ON public.capsule_members
FOR UPDATE TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Members can leave before sealing" ON public.capsule_members;
CREATE POLICY "Members can leave before sealing" ON public.capsule_members
FOR DELETE TO authenticated
USING (
  auth.uid() = user_id
  AND NOT EXISTS (
    SELECT 1 FROM public.private_letters l
    WHERE l.capsule_id = capsule_id AND l.user_id = auth.uid() AND l.status = 'sealed'
  )
);

-- invitations: readable only through the resolve function; no direct client access
DROP POLICY IF EXISTS "No direct invitation access" ON public.invitations;
CREATE POLICY "No direct invitation access" ON public.invitations
FOR SELECT TO authenticated
USING (false);

-- private_letters: strictly owner-only, and only after the capsule opens (sealed rows).
-- Draft rows are always readable/writable by the owner so autosave works.
DROP POLICY IF EXISTS "Owners manage draft letters" ON public.private_letters;
CREATE POLICY "Owners manage draft letters" ON public.private_letters
FOR SELECT TO authenticated
USING (auth.uid() = user_id AND status = 'draft');

DROP POLICY IF EXISTS "Owners read sealed letters after opening" ON public.private_letters;
CREATE POLICY "Owners read sealed letters after opening" ON public.private_letters
FOR SELECT TO authenticated
USING (
  auth.uid() = user_id
  AND status = 'sealed'
  AND EXISTS (
    SELECT 1 FROM public.capsules c
    WHERE c.id = capsule_id AND c.opening_at <= now()
  )
);

DROP POLICY IF EXISTS "Owners create draft letters" ON public.private_letters;
CREATE POLICY "Owners create draft letters" ON public.private_letters
FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id AND status = 'draft');

DROP POLICY IF EXISTS "Owners edit draft letters only" ON public.private_letters;
CREATE POLICY "Owners edit draft letters only" ON public.private_letters
FOR UPDATE TO authenticated
USING (auth.uid() = user_id AND status = 'draft')
WITH CHECK (auth.uid() = user_id AND status IN ('draft', 'sealed'));

-- letter_media: follows the letter's visibility
DROP POLICY IF EXISTS "Owners manage own letter media" ON public.letter_media;
CREATE POLICY "Owners manage own letter media" ON public.letter_media
FOR ALL TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.private_letters l
    WHERE l.id = letter_id AND l.user_id = auth.uid()
      AND (l.status = 'draft' OR EXISTS (
        SELECT 1 FROM public.capsules c WHERE c.id = l.capsule_id AND c.opening_at <= now()
      ))
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.private_letters l
    WHERE l.id = letter_id AND l.user_id = auth.uid()
  )
);

-- reflections: owner-only within capsules they belong to
DROP POLICY IF EXISTS "Owners manage own reflections" ON public.reflections;
CREATE POLICY "Owners manage own reflections" ON public.reflections
FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (
    SELECT 1 FROM public.capsule_members m
    WHERE m.capsule_id = capsule_id AND m.user_id = auth.uid()
  )
);

-- notification_preferences: owner-only
DROP POLICY IF EXISTS "Users manage own notification preferences" ON public.notification_preferences;
CREATE POLICY "Users manage own notification preferences" ON public.notification_preferences
FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- notification_logs and audit_logs: no client policies at all (service role only)

-- ---------- grants ----------
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (display_name) ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.capsules TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.capsule_members TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.private_letters TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.letter_media TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.reflections TO authenticated;
GRANT ALL ON public.notification_preferences TO authenticated;

-- ---------- private storage bucket for letter media ----------
INSERT INTO storage.buckets (id, name, public)
VALUES ('letter-media', 'letter-media', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Users manage own letter media files" ON storage.objects;
CREATE POLICY "Users manage own letter media files" ON storage.objects
FOR ALL TO authenticated
USING (
  bucket_id = 'letter-media'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'letter-media'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
