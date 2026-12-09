import { useEffect, useState, useCallback } from 'react';
import { supabase, Capsule, CapsuleMember } from './supabase';

export type CapsuleWithRole = Capsule & {
  role: 'owner' | 'member';
  submission_status: 'draft' | 'sealed';
  has_reflection?: boolean;
};

export function useMyCapsules() {
  const [capsules, setCapsules] = useState<CapsuleWithRole[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const { data: memberships, error: mErr } = await supabase
      .from('capsule_members')
      .select('capsule_id, submission_status')
      .eq('user_id', (await supabase.auth.getUser()).data.user?.id ?? '');

    if (mErr) {
      setError(mErr.message);
      setCapsules([]);
      return;
    }
    if (!memberships || memberships.length === 0) {
      setCapsules([]);
      return;
    }

    const ids = memberships.map((m) => m.capsule_id);
    const [{ data: caps, error: cErr }, { data: owners, error: oErr }] = await Promise.all([
      supabase.from('capsules').select('*').in('id', ids).order('opening_at', { ascending: true }),
      supabase.from('capsules').select('id, owner_id').in('id', ids),
    ]);

    if (cErr || oErr) {
      setError(cErr?.message || oErr?.message || 'Failed to load capsules');
      setCapsules([]);
      return;
    }

    const ownerMap = new Map((owners ?? []).map((o) => [o.id, o.owner_id]));
    const statusMap = new Map(memberships.map((m) => [m.capsule_id, m.submission_status]));

    const { data: refl } = await supabase
      .from('reflections')
      .select('capsule_id')
      .in('capsule_id', ids);
    const reflSet = new Set((refl ?? []).map((r) => r.capsule_id));

    const userId = (await supabase.auth.getUser()).data.user?.id ?? '';
    const result: CapsuleWithRole[] = (caps ?? []).map((c) => ({
      ...c,
      role: ownerMap.get(c.id) === userId ? 'owner' : 'member',
      submission_status: (statusMap.get(c.id) as 'draft' | 'sealed') ?? 'draft',
      has_reflection: reflSet.has(c.id),
    }));
    setCapsules(result);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { capsules, error, reload: load };
}

export function useCapsuleDetail(capsuleId: string | undefined) {
  const [capsule, setCapsule] = useState<Capsule | null>(null);
  const [myMembership, setMyMembership] = useState<CapsuleMember | null>(null);
  const [letter, setLetter] = useState<{ status: string; sealed_at: string | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!capsuleId) return;
    setLoading(true);
    setError(null);

    const [{ data: cap, error: capErr }, { data: mem, error: memErr }] = await Promise.all([
      supabase.from('capsules').select('*').eq('id', capsuleId).maybeSingle(),
      supabase
        .from('capsule_members')
        .select('*')
        .eq('capsule_id', capsuleId)
        .eq('user_id', (await supabase.auth.getUser()).data.user?.id ?? '')
        .maybeSingle(),
    ]);

    if (capErr || memErr || !cap) {
      setError(capErr?.message || memErr?.message || 'Capsule not found.');
      setLoading(false);
      return;
    }
    setCapsule(cap);
    setMyMembership(mem ?? null);

    const { data: l } = await supabase
      .from('private_letters')
      .select('status, sealed_at')
      .eq('capsule_id', capsuleId)
      .eq('user_id', (await supabase.auth.getUser()).data.user?.id ?? '')
      .maybeSingle();
    setLetter(l ?? null);
    setLoading(false);
  }, [capsuleId]);

  useEffect(() => {
    load();
  }, [load]);

  return { capsule, myMembership, letter, loading, error, reload: load };
}
