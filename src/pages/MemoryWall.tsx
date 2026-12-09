import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Lock, Users } from 'lucide-react';
import { supabase, Capsule, CapsuleMember } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/Toast';
import { StarsBackground, formatDate, useServerCountdown } from '@/components/Atmosphere';
import { SiteNav, SiteFooter } from '@/components/Layout';
import { Spinner } from '@/components/Modal';
import { PhotoFilterPicker, PHOTO_FILTERS } from '@/components/PhotoFilterPicker';

const REACTIONS = ['✨', '💛', '🌟', '🕯️', '🕊️', '🤍', '🌿', '⭐'] as const;

type WallPhoto = { media_id: string; storage_path: string; participant_name: string };
type ReactionRow = { id: string; user_id: string; emoji: string };

export default function MemoryWall() {
  const { id: capsuleId } = useParams<{ id: string }>();
  const { user } = useAuth();
  const toast = useToast();

  const [capsule, setCapsule] = useState<Capsule | null>(null);
  const [names, setNames] = useState<CapsuleMember[] | null>(null);
  const [photos, setPhotos] = useState<WallPhoto[]>([]);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [reactions, setReactions] = useState<ReactionRow[]>([]);
  const [filter, setFilter] = useState('none');
  const [loading, setLoading] = useState(true);
  const [notMember, setNotMember] = useState(false);

  const { opened, parts } = useServerCountdown(capsule?.opening_at ?? null);

  useEffect(() => {
    (async () => {
      if (!capsuleId || !user) return;
      const [{ data: cap }, { data: mem }] = await Promise.all([
        supabase.from('capsules').select('*').eq('id', capsuleId).maybeSingle(),
        supabase
          .from('capsule_members')
          .select('id')
          .eq('capsule_id', capsuleId)
          .eq('user_id', user.id)
          .maybeSingle(),
      ]);
      if (!cap || !mem) {
        setNotMember(true);
        setLoading(false);
        return;
      }
      setCapsule(cap);

      const [{ data: members }, { data: rx }] = await Promise.all([
        supabase
          .from('capsule_members')
          .select('*')
          .eq('capsule_id', capsuleId)
          .order('joined_at', { ascending: true }),
        supabase.from('memory_wall_reactions').select('id, user_id, emoji').eq('capsule_id', capsuleId),
      ]);
      setNames((members ?? []).filter((m) => m.public_name_consent));
      setReactions(rx ?? []);
      setLoading(false);
    })();
  }, [capsuleId, user]);

  // Shared photos + their signed URLs (only exist after opening).
  useEffect(() => {
    (async () => {
      if (!capsuleId || !user || !opened) return;
      const { data: wallPhotos } = await supabase.rpc('memory_wall_photos', {
        p_capsule_id: capsuleId,
      });
      const rows = (wallPhotos ?? []) as WallPhoto[];
      setPhotos(rows);
      const urlMap: Record<string, string> = {};
      for (const row of rows) {
        const { data: signed } = await supabase.storage
          .from('letter-media')
          .createSignedUrl(row.storage_path, 3600);
        if (signed) urlMap[row.media_id] = signed.signedUrl;
      }
      setPhotoUrls(urlMap);
    })();
  }, [capsuleId, user, opened]);

  async function toggleReaction(emoji: string) {
    if (!capsuleId || !user) return;
    const mine = reactions.find((r) => r.user_id === user.id && r.emoji === emoji);
    if (mine) {
      setReactions((all) => all.filter((r) => r.id !== mine.id));
      const { error } = await supabase.from('memory_wall_reactions').delete().eq('id', mine.id);
      if (error) {
        toast('error', 'The reaction could not be removed.');
        setReactions((all) => [...all, mine]);
      }
    } else {
      const optimistic: ReactionRow = {
        id: `temp-${emoji}`,
        user_id: user.id,
        emoji,
      };
      setReactions((all) => [...all, optimistic]);
      const { data, error } = await supabase
        .from('memory_wall_reactions')
        .insert({ capsule_id: capsuleId, user_id: user.id, emoji })
        .select('id, user_id, emoji')
        .single();
      if (error) {
        setReactions((all) => all.filter((r) => r.id !== optimistic.id));
        toast('error', 'The reaction could not be saved.');
        return;
      }
      setReactions((all) => all.map((r) => (r.id === optimistic.id ? data : r)));
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-ink">
        <StarsBackground />
        <SiteNav />
        <Spinner label="Approaching the wall…" />
      </div>
    );
  }

  if (notMember || !capsule) {
    return (
      <div className="min-h-screen bg-ink">
        <StarsBackground />
        <SiteNav />
        <div className="container-page pt-40 pb-24 max-w-md text-center">
          <h1 className="heading-md">This wall is not yours to read.</h1>
          <Link to="/dashboard" className="btn-ghost mt-8">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  // BEFORE OPENING: aggregate info only, no identities.
  if (!opened) {
    return (
      <div className="min-h-screen bg-ink">
        <StarsBackground />
        <SiteNav />
        <main className="relative pt-36 pb-24">
          <div className="container-page max-w-2xl text-center animate-fade-in">
            <Lock size={26} className="mx-auto text-gold" />
            <h1 className="heading-lg mt-8 text-balance">The wall keeps its silence.</h1>
            <p className="mt-5 text-steel leading-relaxed max-w-lg mx-auto">
              Participant names, photographs, and reactions stay hidden until the capsule opens.
              The letters themselves remain private, always.
            </p>
            {parts && (
              <div className="mt-10 grid grid-cols-4 gap-3 max-w-md mx-auto">
                {[
                  ['DAYS', parts.days],
                  ['HOURS', parts.hours],
                  ['MINUTES', parts.minutes],
                  ['SECONDS', parts.seconds],
                ].map(([label, value]) => (
                  <div key={label} className="card-surface px-2 py-4">
                    <p className="font-serif text-2xl text-ivory tabular-nums">
                      {String(value).padStart(2, '0')}
                    </p>
                    <p className="mt-1 text-[9px] tracking-[0.2em] text-gold-muted">{label}</p>
                  </div>
                ))}
              </div>
            )}
            <Link to={`/capsule/${capsule.id}`} className="btn-ghost mt-10">
              Back to the Capsule
            </Link>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  // AFTER OPENING: the reveal.
  const filterCss = PHOTO_FILTERS.find((f) => f.id === filter)?.css;

  return (
    <div className="min-h-screen bg-ink relative overflow-hidden">
      <StarsBackground />
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse 70% 60% at 50% 100%, rgba(197,164,109,0.14), transparent 70%)',
        }}
      />
      <SiteNav />

      <main className="relative pt-36 pb-24">
        <div className="container-page max-w-4xl text-center">
          <p className="eyebrow animate-fade-in-slow">{capsule.title}</p>
          <h1 className="heading-xl mt-6 animate-fade-in-slow" style={{ animationDelay: '0.3s' }}>
            WE WERE <span className="text-gold-soft">HERE.</span>
          </h1>
          <p className="mt-6 text-steel animate-fade-in-slow" style={{ animationDelay: '0.6s' }}>
            Five years ago, we left a piece of ourselves here.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-x-8 gap-y-2 text-[12px] text-steel-dim animate-fade-in-slow" style={{ animationDelay: '0.8s' }}>
            <span>Created {formatDate(capsule.created_at)}</span>
            <span>Opened {formatDate(capsule.opening_at)}</span>
            <span className="inline-flex items-center gap-1.5">
              <Users size={13} /> {names?.length ?? 0} names on the wall
            </span>
          </div>

          <div className="mt-16 flex flex-wrap justify-center gap-x-8 gap-y-6">
            {names?.map((m, i) => (
              <span
                key={m.id}
                className="font-serif text-2xl md:text-3xl text-ivory/90 animate-fade-in-slow transition-colors hover:text-gold-soft cursor-default"
                style={{ animationDelay: `${1 + i * 0.28}s` }}
              >
                {m.display_name}
              </span>
            ))}
          </div>

          {names?.length === 0 && (
            <p className="mt-16 text-steel">
              No one chose to have their name displayed. The wall holds their absence gracefully.
            </p>
          )}

          {/* SHARED PHOTOGRAPHS */}
          {photos.length > 0 && (
            <div className="mt-16 animate-fade-in-slow">
              <p className="eyebrow mb-6">Photographs left behind</p>
              <div className="flex justify-center">
                <PhotoFilterPicker value={filter} onChange={setFilter} />
              </div>
              <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 gap-4 text-left">
                {photos.map((p) =>
                  photoUrls[p.media_id] ? (
                    <figure key={p.media_id}>
                      <img
                        src={photoUrls[p.media_id]}
                        alt={`A memory from ${p.participant_name}`}
                        className="w-full aspect-square rounded-sm border border-ink-border object-cover shadow-xl transition-[filter] duration-700"
                        style={filterCss ? { filter: filterCss } : undefined}
                      />
                      <figcaption className="mt-2 text-[11px] uppercase tracking-[0.14em] text-steel-dim">
                        {p.participant_name}
                      </figcaption>
                    </figure>
                  ) : null
                )}
              </div>
            </div>
          )}

          {/* REACTIONS */}
          <div className="card-surface mx-auto mt-14 max-w-xl p-6 animate-fade-in-slow">
            <p className="eyebrow mb-1.5">Leave a feeling on the wall</p>
            <p className="text-[13px] text-steel mb-5">
              One of each. Everyone who opens the wall will see them, and who they belong to.
            </p>
            <div className="flex flex-wrap justify-center gap-2.5">
              {REACTIONS.map((emoji) => {
                const mine = user ? reactions.some((r) => r.user_id === user.id && r.emoji === emoji) : false;
                const count = reactions.filter((r) => r.emoji === emoji).length;
                return (
                  <button
                    key={emoji}
                    onClick={() => toggleReaction(emoji)}
                    aria-pressed={mine}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-lg transition-all duration-300 ${
                      mine
                        ? 'border-gold bg-gold-faint shadow-[0_0_20px_rgba(197,164,109,0.25)] scale-105'
                        : 'border-ink-border hover:border-gold/40 hover:bg-gold-faint/40'
                    }`}
                  >
                    <span>{emoji}</span>
                    {count > 0 && (
                      <span className="text-[11px] tabular-nums text-steel">{count}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-16 animate-fade-in-slow">
            <p className="font-serif text-xl italic text-ivory/80">“Look how far you've come.”</p>
            <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3">
              <Link to={`/capsule/${capsule.id}/open`} className="btn-gold">
                Read My Letter
              </Link>
              <Link to={`/capsule/${capsule.id}/reflect`} className="btn-ghost">
                Write a Reflection
              </Link>
            </div>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
