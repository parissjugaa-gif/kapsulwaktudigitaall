import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export type Profile = {
  id: string;
  display_name: string;
  email: string;
  is_admin: boolean;
  created_at: string;
};

export type Capsule = {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  invitation_code: string;
  created_at: string;
  opening_at: string;
  timezone: string;
  status: 'draft' | 'active' | 'locked';
  cover_image_path: string | null;
};

export type CapsuleMember = {
  id: string;
  capsule_id: string;
  user_id: string;
  display_name: string;
  joined_at: string;
  submission_status: 'draft' | 'sealed';
  public_name_consent: boolean;
  email_notification_consent: boolean;
  whatsapp_notification_consent: boolean;
};

export type PrivateLetter = {
  id: string;
  capsule_id: string;
  user_id: string;
  letter_content: string;
  created_at: string;
  updated_at: string;
  sealed_at: string | null;
  status: 'draft' | 'sealed';
};

export type Reflection = {
  id: string;
  capsule_id: string;
  user_id: string;
  content: string;
  created_at: string;
};
