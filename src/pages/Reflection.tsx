import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Plus } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/Toast';
import { StarsBackground, formatDate } from '@/components/Atmosphere';
import { SiteNav, SiteFooter } from '@/components/Layout';
import { Spinner } from '@/components/Modal';

const QUESTIONS = [
  'Did you achieve what you dreamed of?',
  'What changed in your life?',
  'What surprised you the most?',
  'What did you learn?',
  'What would you tell your past self?',
  'What do you hope for the next five years?',
];

export default function Reflection() {
  const { id: capsuleId } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [capsule, setCapsule] = useState<{ id: string; title: string; opening_at: string } | null>(null);
  const [existing, setExisting] = useState<string | null>(null);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [blocked, setBlocked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showQuestions, setShowQuestions] = useState(false);

  useEffect(() => {
    (async () => {
      if (!capsuleId || !user) return;
      const [{ data: cap }, { data: mem }, { data: letter }] = await Promise.all([
        supabase.from('capsules').select('id, title, opening_at').eq('id', capsuleId).maybeSingle(),
        supabase
          .from('capsule_members')
          .select('id')
          .eq('capsule_id', capsuleId)
          .eq('user_id', user.id)
          .maybeSingle(),
        supabase
          .from('private_letters')
          .select('id, status')
          .eq('capsule_id', capsuleId)
          .eq('user_id', user.id)
          .maybeSingle(),
      ]);
      if (!cap || !mem || !letter || letter.status !== 'sealed') {
        setBlocked(true);
        setLoading(false);
        return;
      }
      setCapsule(cap);
      const { data: refl } = await supabase
        .from('reflections')
        .select('content')
        .eq('capsule_id', capsuleId)
        .eq('user_id', user.id)
        .maybeSingle();
      if (refl) {
        setExisting(refl.content);
        setContent(refl.content);
      }
      setLoading(false);
    })();
  }, [capsuleId, user]);

  async function save() {
    if (!capsuleId || !user) return;
    if (content.trim().length < 10) {
      toast('error', 'Give your reflection a few more words — it deserves them.');
      return;
    }
    setSaving(true);
    const { error } = await supabase.from('reflections').upsert({
      capsule_id: capsuleId,
      user_id: user.id,
      content: content.trim(),
    });
    setSaving(false);
    if (error) {
      toast('error', 'Your reflection could not be saved.');
      return;
    }
    setSaved(true);
    toast('success', 'Your reflection is saved. The circle is complete.');
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-ink">
        <StarsBackground />
        <SiteNav />
        <Spinner label="Gathering your thoughts…" />
      </div>
    );
  }

  if (blocked || !capsule) {
    return (
      <div className="min-h-screen bg-ink">
        <StarsBackground />
        <SiteNav />
        <div className="container-page pt-40 pb-24 max-w-md text-center">
          <h1 className="heading-md">There is nothing to reflect on yet.</h1>
          <p className="mt-4 text-steel">Reflections open after you have read your own letter.</p>
          <Link to="/dashboard" className="btn-ghost mt-8">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grain min-h-screen bg-ink">
      <StarsBackground />
      <SiteNav />

      <main className="relative pt-28 pb-8">
        <div className="container-page max-w-2xl">
          <Link
            to={`/capsule/${capsule.id}/open`}
            className="inline-flex items-center gap-2 text-sm text-steel hover:text-ivory transition-colors"
          >
            <ArrowLeft size={15} /> Back to your letter
          </Link>

          <header className="mt-10 animate-rise-in">
            <p className="eyebrow mb-4">{capsule.title} · Opened {formatDate(capsule.opening_at)}</p>
            <h1 className="heading-lg text-balance">Now, meet the person you've become.</h1>
            <p className="mt-4 text-steel leading-relaxed">
              {existing
                ? 'You have already written here. You may refine your words as the years continue.'
                : 'Answer what moves you. Ignore what does not. This is a conversation with your past self.'}
            </p>
          </header>

          <div className="letter-paper mt-10 rounded-md p-6 md:p-10 shadow-2xl">
            <textarea
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                setSaved(false);
              }}
              placeholder="Dear past me…"
              className="w-full min-h-[40vh] bg-transparent font-serif text-[17px] md:text-[19px] leading-[1.9] text-[#262118] placeholder:text-[#262118]/35 outline-none resize-y"
            />
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button className="btn-quiet" onClick={() => setShowQuestions((s) => !s)}>
              Guiding questions
            </button>
            <button className="btn-gold ml-auto" onClick={save} disabled={saving}>
              {saving ? 'Saving…' : saved ? (
                <>
                  <Check size={15} /> Saved
                </>
              ) : existing ? 'Update Reflection' : 'Save Reflection'}
            </button>
          </div>

          {showQuestions && (
            <div className="card-surface mt-6 p-6 animate-fade-in">
              <p className="eyebrow mb-4">If you need a beginning</p>
              <ul className="space-y-2.5">
                {QUESTIONS.map((q) => (
                  <li key={q}>
                    <button
                      className="text-left text-sm text-steel transition-colors hover:text-gold"
                      onClick={() => setContent((c) => (c ? `${c}\n\n${q}\n` : `${q}\n`))}
                    >
                      {q}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="card-surface mt-10 p-8 text-center">
            <h2 className="font-serif text-2xl text-ivory text-balance">
              Ready for another journey?
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm text-steel leading-relaxed">
              Some circles write again every five years. Begin the next capsule and keep the ritual
              alive.
            </p>
            <button className="btn-gold mt-6" onClick={() => navigate('/create')}>
              <Plus size={15} /> Create the Next Capsule
            </button>
          </div>
          <div className="pb-16" />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
