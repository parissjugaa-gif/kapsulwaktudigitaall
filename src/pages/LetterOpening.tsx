import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Download, Feather, Lock, Printer } from 'lucide-react';
import { supabase, Capsule, PrivateLetter } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { StarsBackground, formatDate, formatDateTime } from '@/components/Atmosphere';
import { Spinner } from '@/components/Modal';
import { PhotoFilterPicker } from '@/components/PhotoFilterPicker';

type Stage = 'dark' | 'passed' | 'name' | 'envelope' | 'opening' | 'letter';

type LetterMedia = { id: string; storage_path: string; media_type: 'image' | 'audio' };

export default function LetterOpening() {
  const { id: capsuleId } = useParams<{ id: string }>();
  const { user, profile } = useAuth();

  const [stage, setStage] = useState<Stage>('dark');
  const [capsule, setCapsule] = useState<Capsule | null>(null);
  const [letter, setLetter] = useState<PrivateLetter | null>(null);
  const [media, setMedia] = useState<LetterMedia[]>([]);
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [notReady, setNotReady] = useState(false);
  const [draftCase, setDraftCase] = useState(false);
  const [filter, setFilter] = useState('none');
  const timerRefs = useRef<number[]>([]);

  useEffect(() => {
    (async () => {
      if (!capsuleId || !user) return;
      const [{ data: cap }, { data: letter }, { data: mem }] = await Promise.all([
        supabase.from('capsules').select('*').eq('id', capsuleId).maybeSingle(),
        supabase
          .from('private_letters')
          .select('*')
          .eq('capsule_id', capsuleId)
          .eq('user_id', user.id)
          .maybeSingle(),
        supabase
          .from('capsule_members')
          .select('id')
          .eq('capsule_id', capsuleId)
          .eq('user_id', user.id)
          .maybeSingle(),
      ]);

      if (!cap || !mem) {
        setNotReady(true);
        setLoading(false);
        return;
      }
      setCapsule(cap);
      if (!letter) {
        setNotReady(true);
        setLoading(false);
        return;
      }
      if (letter.status === 'draft') {
        setDraftCase(true);
        setLoading(false);
        return;
      }

      setLetter(letter);
      const { data: m } = await supabase
        .from('letter_media')
        .select('id, storage_path, media_type')
        .eq('letter_id', letter.id);
      const mediaRows = (m ?? []) as LetterMedia[];
      setMedia(mediaRows);

      // Short-lived signed URLs; private bucket requires signing for each asset.
      const urlMap: Record<string, string> = {};
      for (const row of mediaRows) {
        const { data: signed } = await supabase.storage
          .from('letter-media')
          .createSignedUrl(row.storage_path, 3600);
        if (signed) urlMap[row.id] = signed.signedUrl;
      }
      setMediaUrls(urlMap);
      setLoading(false);
    })();
  }, [capsuleId, user]);

  // Cinematic sequence
  useEffect(() => {
    if (!letter) return;
    const push = (fn: () => void, delay: number) =>
      timerRefs.current.push(window.setTimeout(fn, delay));
    push(() => setStage('passed'), 1600);
    push(() => setStage('name'), 4200);
    push(() => setStage('envelope'), 6600);
    return () => timerRefs.current.forEach(clearTimeout);
  }, [letter]);

  function openEnvelope() {
    if (stage !== 'envelope') return;
    setStage('opening');
    window.setTimeout(() => setStage('letter'), 1900);
  }

  const letterText = useMemo(
    () => (letter?.letter_content ?? '').trim() || 'This letter was left empty — but the gesture was not.',
    [letter]
  );

  const voiceNote = media.find((m) => m.media_type === 'audio') ?? null;
  const photos = media.filter((m) => m.media_type === 'image');

  async function downloadPdf() {
    if (!letter || !capsule) return;
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const margin = 64;
    const width = doc.internal.pageSize.getWidth() - margin * 2;
    doc.setFont('times', 'italic');
    doc.setFontSize(22);
    doc.text('Dear Future Me.', margin, margin + 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(120);
    doc.text(
      `${capsule.title} · Written ${formatDate(letter.created_at)} · Opened ${formatDate(new Date().toISOString())}`,
      margin,
      margin + 34
    );
    doc.setTextColor(30);
    doc.setFontSize(12);
    const lines = doc.splitTextToSize(letterText, width);
    doc.text(lines, margin, margin + 64);
    let y = margin + 64 + lines.length * 17;
    for (const row of photos) {
      const url = mediaUrls[row.id];
      if (!url) continue;
      try {
        const img = await fetch(url).then((r) => r.blob());
        const b64 = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(img);
        });
        if (y > 640) {
          doc.addPage();
          y = margin;
        }
        doc.addImage(b64, 'JPEG', margin, y, 200, 150);
        y += 170;
      } catch {
        /* skip unreadable image */
      }
    }
    doc.save('letter-to-my-future-self.pdf');
  }

  function printLetter() {
    const photoEls = photos
      .map((m) => (mediaUrls[m.id] ? `<img src="${mediaUrls[m.id]}" />` : ''))
      .join('');
    const voiceBlock = voiceNote && mediaUrls[voiceNote.id]
      ? `<audio controls src="${mediaUrls[voiceNote.id]}"></audio>`
      : '';
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(`<!doctype html><html><head><title>Dear Future Me</title>
      <style>
        body{font-family:Georgia,serif;line-height:1.9;color:#262118;max-width:42rem;margin:3rem auto;padding:0 1.5rem;}
        h1{font-style:italic;font-weight:400;} p.meta{color:#888;font-size:.8rem;font-family:system-ui;}
        img{max-width:100%;border-radius:4px;margin:.5rem;}
      </style></head><body>
      <h1>Dear Future Me.</h1>
      <p class="meta">${capsule?.title ?? ''} · Written ${letter ? formatDate(letter.created_at) : ''}</p>
      <div>${letterText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br/>')}</div>
      ${voiceBlock}
      <div>${photoEls}</div>
      <script>window.print()<\/script>
      </body></html>`);
    w.document.close();
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-ink flex items-center justify-center">
        <StarsBackground />
        <Spinner label="The vault is turning its key…" />
      </div>
    );
  }

  if (notReady || !capsule) {
    return (
      <div className="min-h-screen bg-ink relative">
        <StarsBackground />
        <div className="relative flex min-h-screen items-center justify-center px-4 text-center">
          <div className="max-w-md">
            <Lock size={28} className="mx-auto text-gold" />
            <h1 className="heading-md mt-6">
              {draftCase ? 'You never sealed a letter.' : 'It is not time yet.'}
            </h1>
            <p className="mt-4 text-steel leading-relaxed">
              {draftCase
                ? 'This capsule holds no sealed letter from you, so there is nothing to open.'
                : 'The server holds the key, and the server says the moment has not arrived. Patience.'}
            </p>
            <Link to={`/capsule/${capsuleId}`} className="btn-ghost mt-8">
              Back to the Capsule
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const filterCss = filter === 'none' ? undefined : filter;

  return (
    <div className="min-h-screen bg-ink relative overflow-hidden">
      <StarsBackground />

      {stage === 'dark' && <div className="fixed inset-0" onClick={() => setStage('passed')} />}

      {stage === 'passed' && (
        <div className="fixed inset-0 flex items-center justify-center px-4 animate-fade-in-slow">
          <p className="font-serif text-3xl md:text-5xl italic text-ivory/90 text-center text-balance">
            Five years have passed.
          </p>
        </div>
      )}

      {stage === 'name' && (
        <div className="fixed inset-0 flex flex-col items-center justify-center px-4 animate-fade-in-slow">
          <p className="eyebrow mb-5">This letter belongs to</p>
          <p className="font-serif text-4xl md:text-6xl text-gold-soft text-center">
            {profile?.display_name || 'You'}
          </p>
          <p className="mt-8 text-sm text-steel">
            Written on {formatDate(letter!.created_at)} · {capsule.title}
          </p>
        </div>
      )}

      {stage === 'envelope' && (
        <div className="fixed inset-0 flex flex-col items-center justify-center px-4 animate-fade-in-slow">
          <p className="eyebrow mb-10">From your past self</p>
          <button
            onClick={openEnvelope}
            className="group relative outline-none animate-seal-pulse"
            aria-label="Open the envelope"
          >
            <svg viewBox="0 0 400 260" className="w-72 md:w-96 drop-shadow-[0_40px_70px_rgba(0,0,0,0.8)]">
              <defs>
                <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1C2944" />
                  <stop offset="100%" stopColor="#121C30" />
                </linearGradient>
                <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#E2CF9F" />
                  <stop offset="100%" stopColor="#8D7651" />
                </linearGradient>
              </defs>
              <rect x="30" y="70" width="340" height="170" rx="6" fill="url(#body)" stroke="#2C3D5E" strokeWidth="1.5" />
              <path d="M30 76 L200 190 L370 76" fill="none" stroke="#2C3D5E" strokeWidth="1.5" />
              <path d="M30 76 L200 192 L370 76 L370 82 L200 198 L30 82 Z" fill="#1E2C48" stroke="#33456A" strokeWidth="1.5" className="transition-all duration-700 group-hover:translate-y-1" />
              <circle cx="200" cy="185" r="24" fill="#0C1322" stroke="url(#g)" strokeWidth="2" />
              <text x="200" y="192" textAnchor="middle" fill="#C5A46D" fontSize="14" fontFamily="Georgia, serif">V</text>
            </svg>
            <p className="mt-8 text-[12px] uppercase tracking-widest2 text-gold-muted group-hover:text-gold transition-colors">
              Touch to break the seal
            </p>
          </button>
        </div>
      )}

      {stage === 'opening' && (
        <div className="fixed inset-0 flex items-center justify-center animate-fade-in">
          <div className="h-1 w-40 rounded-full bg-gradient-to-r from-transparent via-gold to-transparent animate-shimmer" />
        </div>
      )}

      {stage === 'letter' && letter && (
        <div className="relative min-h-screen px-4 py-24 animate-rise-in">
          <div className="mx-auto max-w-2xl">
            <div className="text-center">
              <p className="eyebrow">{capsule.title}</p>
              <h1 className="heading-lg mt-4 italic">Dear Future Me.</h1>
              <p className="mt-4 text-sm text-steel">
                Written {formatDate(letter.created_at)}
                {letter.sealed_at ? ` · Sealed ${formatDateTime(letter.sealed_at)}` : ''}
              </p>
            </div>

            <div className="letter-paper mt-10 rounded-md p-8 md:p-12 font-serif text-[17px] md:text-[19px] leading-[1.9] whitespace-pre-wrap">
              {letterText}
            </div>

            {voiceNote && mediaUrls[voiceNote.id] && (
              <div className="card-surface mt-8 p-6">
                <p className="eyebrow mb-4">A voice from your past</p>
                <p className="text-sm text-steel mb-4">
                  Recorded on the day you wrote this letter. Press play to hear who you were.
                </p>
                <audio controls src={mediaUrls[voiceNote.id]} className="w-full" />
              </div>
            )}

            {photos.length > 0 && (
              <div className="mt-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="eyebrow">Photographs kept with the letter</p>
                  <PhotoFilterPicker value={filter} onChange={setFilter} />
                </div>
                <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {photos.map((m) =>
                    mediaUrls[m.id] ? (
                      <img
                        key={m.id}
                        src={mediaUrls[m.id]}
                        alt="A memory kept with the letter"
                        className="w-full aspect-square rounded-sm border border-ink-border object-cover shadow-xl transition-[filter] duration-700"
                        style={filterCss ? { filter: filterCss } : undefined}
                      />
                    ) : null
                  )}
                </div>
              </div>
            )}

            <p className="mt-14 text-center font-serif text-2xl italic text-gold-soft">
              “Look how far you've come.”
            </p>

            <div className="mt-10 flex flex-wrap justify-center gap-3">
              <Link to={`/capsule/${capsule.id}/reflect`} className="btn-gold">
                <Feather size={15} /> Write Your Reflection <ArrowRight size={14} />
              </Link>
              <button className="btn-ghost" onClick={downloadPdf}>
                <Download size={15} /> Download PDF
              </button>
              <button className="btn-ghost" onClick={printLetter}>
                <Printer size={15} /> Print
              </button>
            </div>

            <p className="mt-10 text-center">
              <Link to={`/capsule/${capsule.id}/memory-wall`} className="text-[12px] uppercase tracking-widest2 text-steel hover:text-gold transition-colors">
                Visit the Memory Wall
              </Link>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
