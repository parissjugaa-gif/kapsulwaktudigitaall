import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  ImagePlus,
  Lock,
  Mic,
  Paperclip,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/Toast';
import { StarsBackground, formatDateTime } from '@/components/Atmosphere';
import { SiteNav, SiteFooter } from '@/components/Layout';
import { Modal, ConfirmModal, Spinner } from '@/components/Modal';

const PROMPTS = [
  'Siapa aku hari ini?',
  'Seperti apa kehidupanku saat ini?',
  'Apa yang sedang aku hadapi sekarang?',
  'Apa mimpi terbesarku?',
  'Apa yang aku takutkan?',
  'Apa yang ingin aku capai dalam lima tahun?',
  'Siapa saja orang yang paling dekat denganku?',
  'Apa yang kuingatkan pada diriku di masa depan?',
  'Pesan apa yang ingin aku tinggalkan untuk diriku sendiri?',
];

const MAX_VOICE_SECONDS = 120;

type Media = {
  id: string;
  storage_path: string;
  media_type: 'image' | 'audio';
  preview?: string;
  signedUrl?: string;
};

export default function LetterEditor() {
  const { id: capsuleId } = useParams<{ id: string }>();
  const { user } = useAuth();
  const toast = useToast();

  const [letterId, setLetterId] = useState<string | null>(null);
  const [content, setContent] = useState('');
  const [media, setMedia] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [sealed, setSealed] = useState(false);
  const [sealedAt, setSealedAt] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sealing, setSealing] = useState(false);
  const [showPrompts, setShowPrompts] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  const editorRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dirtyRef = useRef(false);

  const voiceNote = media.find((m) => m.media_type === 'audio') ?? null;

  const signMediaUrl = useCallback(async (path: string) => {
    const { data } = await supabase.storage.from('letter-media').createSignedUrl(path, 3600);
    return data?.signedUrl;
  }, []);

  // Load draft
  useEffect(() => {
    (async () => {
      if (!capsuleId || !user) return;
      const [{ data: cap }, { data: mem }] = await Promise.all([
        supabase.from('capsules').select('opening_at').eq('id', capsuleId).maybeSingle(),
        supabase
          .from('capsule_members')
          .select('submission_status')
          .eq('capsule_id', capsuleId)
          .eq('user_id', user.id)
          .maybeSingle(),
      ]);
      if (!cap) {
        setBlocked('Kapsul ini tidak dapat ditemukan.');
        setLoading(false);
        return;
      }
      if (new Date(cap.opening_at) <= new Date()) {
        setBlocked('Kapsul ini telah terbuka.');
        setLoading(false);
        return;
      }
      if (!mem) {
        setBlocked('Kamu bukan peserta dari kapsul ini.');
        setLoading(false);
        return;
      }
      if (mem.submission_status === 'sealed') {
        setSealed(true);
        const { data: l } = await supabase
          .from('private_letters')
          .select('id, sealed_at, status, letter_content')
          .eq('capsule_id', capsuleId)
          .eq('user_id', user.id)
          .maybeSingle();
        if (l) {
          setSealedAt(l.sealed_at);
          setContent(l.letter_content);
          setLetterId(l.id);
          const { data: m } = await supabase
            .from('letter_media')
            .select('id, storage_path, media_type')
            .eq('letter_id', l.id);
          const rows = (m ?? []) as Media[];
          setMedia(rows);
          const withUrls = await Promise.all(
            rows.map(async (row) => ({ ...row, signedUrl: await signMediaUrl(row.storage_path) }))
          );
          setMedia(withUrls);
        }
      } else {
        let { data: l } = await supabase
          .from('private_letters')
          .select('id, letter_content, updated_at')
          .eq('capsule_id', capsuleId)
          .eq('user_id', user.id)
          .maybeSingle();
        if (!l) {
          const { data: created } = await supabase
            .from('private_letters')
            .insert({ capsule_id: capsuleId, letter_content: '' })
            .select('id, letter_content, updated_at')
            .single();
          l = created;
        }
        if (l) {
          setLetterId(l.id);
          setContent(l.letter_content ?? '');
          setSavedAt(l.updated_at ? new Date(l.updated_at) : null);
          const { data: m } = await supabase
            .from('letter_media')
            .select('id, storage_path, media_type')
            .eq('letter_id', l.id);
          const rows = (m ?? []) as Media[];
          setMedia(rows);
          const withUrls = await Promise.all(
            rows.map(async (row) => ({ ...row, signedUrl: await signMediaUrl(row.storage_path) }))
          );
          setMedia(withUrls);
        }
      }
      setLoading(false);
    })();
  }, [capsuleId, user, signMediaUrl]);

  // Autosave (debounced)
  const save = useCallback(
    async (text: string) => {
      if (!letterId) return;
      setSaving(true);
      const { error } = await supabase
        .from('private_letters')
        .update({ letter_content: text })
        .eq('id', letterId);
      setSaving(false);
      if (!error) setSavedAt(new Date());
    },
    [letterId]
  );

  useEffect(() => {
    if (!letterId || sealed) return;
    if (!dirtyRef.current) return;
    const t = setTimeout(() => save(content), 1400);
    return () => clearTimeout(t);
  }, [content, letterId, sealed, save]);

  async function uploadPhotos(files: FileList | null) {
    if (!files || !letterId || !user) return;
    setUploading(true);
    for (const file of Array.from(files)) {
      if (file.size > 8 * 1024 * 1024) {
        toast('error', `${file.name} berukuran lebih dari 8 MB.`);
        continue;
      }
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `${user.id}/${letterId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await supabase.storage.from('letter-media').upload(path, file, {
        contentType: file.type,
      });
      if (error) {
        toast('error', 'Sebuah foto tidak dapat dilampirkan.');
        continue;
      }
      const { data: inserted } = await supabase
        .from('letter_media')
        .insert({ letter_id: letterId, storage_path: path, media_type: 'image' })
        .select('id, storage_path, media_type')
        .single();
      if (inserted) {
        setMedia((m) => [...m, { ...inserted, preview: URL.createObjectURL(file) }]);
      }
    }
    setUploading(false);
  }

  async function removeMedia(m: Media) {
    await supabase.storage.from('letter-media').remove([m.storage_path]);
    await supabase.from('letter_media').delete().eq('id', m.id);
    setMedia((all) => all.filter((x) => x.id !== m.id));
  }

  // ---------- VOICE NOTES ----------
  async function startRecording() {
    if (voiceNote) {
      toast('info', 'Kamu sudah punya satu rekaman suara. Hapus dulu untuk merekam yang baru.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        void finishRecording();
      };
      rec.start();
      recorderRef.current = rec;
      setRecording(true);
      setRecSeconds(0);
    } catch {
      toast('error', 'Mikrofonmu tidak dapat diakses. Periksa izin di perambanmu.');
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
    recorderRef.current = null;
  }

  useEffect(() => {
    if (!recording) return;
    const t = window.setInterval(() => {
      setRecSeconds((s) => {
        if (s + 1 >= MAX_VOICE_SECONDS) stopRecording();
        return s + 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [recording]);

  async function finishRecording() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setRecording(false);
    if (!letterId || !user || chunksRef.current.length === 0) return;

    const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
    chunksRef.current = [];
    if (blob.size === 0) return;

    const path = `${user.id}/${letterId}/voice-${Date.now()}.webm`;
    const { error: upErr } = await supabase.storage.from('letter-media').upload(path, blob, {
      contentType: 'audio/webm',
    });
    if (upErr) {
      toast('error', 'Rekaman suaramu tidak dapat disimpan.');
      return;
    }
    const { data: inserted, error: rowErr } = await supabase
      .from('letter_media')
      .insert({ letter_id: letterId, storage_path: path, media_type: 'audio' })
      .select('id, storage_path, media_type')
      .single();
    if (rowErr || !inserted) {
      toast('error', 'Rekaman suaramu tidak dapat dilampirkan.');
      return;
    }
    const signedUrl = await signMediaUrl(path);
    setMedia((m) => [...m, { ...inserted, signedUrl }]);
    toast('success', 'Rekaman suaramu telah menempel di surat.');
  }

  async function sealLetter() {
    if (!letterId) return;
    setSealing(true);
    if (recording) stopRecording();
    const { error } = await supabase
      .from('private_letters')
      .update({ status: 'sealed', sealed_at: new Date().toISOString() })
      .eq('id', letterId);
    if (error) {
      setSealing(false);
      setConfirmOpen(false);
      toast('error', 'Surat tidak dapat disegel. Silakan coba lagi.');
      return;
    }
    const { data: mem } = await supabase
      .from('capsule_members')
      .select('id')
      .eq('capsule_id', capsuleId!)
      .eq('user_id', user!.id)
      .maybeSingle();
    if (mem) {
      await supabase.from('capsule_members').update({ submission_status: 'sealed' }).eq('id', mem.id);
    }
    setSealing(false);
    setConfirmOpen(false);
    setSealed(true);
    setSealedAt(new Date().toISOString());
  }

  const words = content.trim() ? content.trim().split(/\s+/).length : 0;
  const images = media.filter((m) => m.media_type === 'image');

  if (loading) {
    return (
      <div className="grain min-h-screen bg-ink">
        <StarsBackground />
        <SiteNav />
        <Spinner label="Preparing your writing desk…" />
      </div>
    );
  }

  if (blocked) {
    return (
      <div className="grain min-h-screen bg-ink">
        <StarsBackground />
        <SiteNav />
        <div className="container-page pt-40 pb-24 max-w-md text-center">
          <h1 className="heading-md">{blocked}</h1>
          <Link to="/dashboard" className="btn-ghost mt-8">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const mediaList = (rows: Media[]) =>
    rows.map((m) =>
      m.preview ? (
        m.preview
      ) : m.signedUrl ? (
        m.signedUrl
      ) : (
        supabase.storage.from('letter-media').getPublicUrl(m.storage_path).data.publicUrl
      )
    );

  // ---------- SEALED STATE ----------
  if (sealed) {
    return (
      <div className="grain min-h-screen bg-ink relative overflow-hidden">
        <StarsBackground />
        <SiteNav />
        <main className="relative pt-40 pb-24 flex items-center justify-center px-4">
          <div className="max-w-lg text-center animate-rise-in">
            <div className="mx-auto h-24 w-24 rounded-full border border-gold/40 flex items-center justify-center bg-gold-faint animate-seal-pulse">
              <Lock size={30} className="text-gold" />
            </div>
            <h1 className="heading-lg mt-10 text-balance">Suratmu telah tersiegel.</h1>
            <p className="mt-5 text-steel leading-relaxed">
              {sealedAt ? `Disiegel pada ${formatDateTime(sealedAt)}. ` : ''}
              Ia tak akan tersentuh — bahkan olehmu sendiri — hingga kapsul terbuka. Kini tak ada
              lagi yang kau butuhkan, selain kesabaran.
            </p>
            <div className="mt-10 flex flex-col sm:flex-row justify-center gap-3">
              <button className="btn-ghost" onClick={() => setPreviewOpen(true)}>
                <Paperclip size={15} /> Lihat salinan baca-saja
              </button>
              <Link to={`/capsule/${capsuleId}`} className="btn-gold">
                Kembali ke Kapsul
              </Link>
            </div>
          </div>
        </main>
        <SiteFooter />
        <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} title="Suratmu yang telah disegel" wide>
          <div className="letter-paper rounded-md p-8 font-serif text-[17px] leading-[1.8] whitespace-pre-wrap max-h-[50vh] overflow-y-auto">
            {content || 'Surat ini kosong.'}
          </div>
          {voiceNote?.signedUrl && (
            <div className="mt-4">
              <p className="field-label">Rekaman suaramu</p>
              <audio controls src={voiceNote.signedUrl} className="w-full" />
            </div>
          )}
          {images.length > 0 && (
            <div className="mt-4 grid grid-cols-4 gap-2">
              {images.map((m) => (
                <img key={m.id} src={mediaList([m])[0]} alt="Attachment" className="aspect-square w-full rounded-sm object-cover" />
              ))}
            </div>
          )}
        </Modal>
      </div>
    );
  }

  // ---------- EDITOR ----------
  return (
    <div className="grain min-h-screen bg-ink">
      <StarsBackground />
      <SiteNav />

      <main className="relative pt-28 pb-8">
        <div className="container-page max-w-3xl">
          <div className="flex items-center justify-between">
            <Link
              to={`/capsule/${capsuleId}`}
              className="inline-flex items-center gap-2 text-sm text-steel hover:text-ivory transition-colors"
            >
              <ArrowLeft size={15} /> Kapsul
            </Link>
            <div className="flex items-center gap-4 text-[12px] text-steel-dim">
              {saving ? (
                <span className="animate-pulse">Menyimpan…</span>
              ) : savedAt ? (
                <span className="inline-flex items-center gap-1.5 text-success">
                  <Check size={13} /> Tersimpan
                </span>
              ) : null}
              <span className="tabular-nums">{words} words</span>
            </div>
          </div>

          <header className="mt-12 text-center animate-rise-in">
            <h1 className="font-serif text-4xl md:text-5xl italic text-ivory">Untuk Diriku di Masa Depan.</h1>
            <p className="mt-4 text-steel">Tarik napas sejenak. Kenang siapa dirimu hari ini.</p>
          </header>

          <div className="letter-paper mt-10 rounded-md p-6 md:p-12 shadow-2xl animate-fade-in">
            <textarea
              ref={editorRef}
              value={content}
              onChange={(e) => {
                dirtyRef.current = true;
                setContent(e.target.value);
              }}
              placeholder="Mulailah dengan cara apa pun yang terasa nyaman. Tidak ada cara yang benar untuk melakukan ini…"
              className="w-full min-h-[45vh] bg-transparent font-serif text-[17px] md:text-[19px] leading-[1.9] text-[#262118] placeholder:text-[#262118]/35 outline-none resize-y"
              spellCheck
            />
          </div>

          {/* VOICE NOTE */}
          <div className="card-surface mt-6 p-6">
            <p className="eyebrow mb-4">Sebuah suara dari hari ini</p>
            {recording ? (
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-2 text-sm text-danger">
                  <span className="h-2.5 w-2.5 rounded-full bg-danger animate-pulse" />
                  Merekam · {String(Math.floor(recSeconds / 60)).padStart(2, '0')}:
                  {String(recSeconds % 60).padStart(2, '0')} / 02:00
                </span>
                <button className="btn-quiet !border-danger/50 !text-danger ml-auto" onClick={stopRecording}>
                  <Square size={13} /> Berhenti
                </button>
              </div>
            ) : voiceNote ? (
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <audio controls src={voiceNote.signedUrl ?? voiceNote.preview} className="flex-1 w-full" />
                <button
                  className="btn-quiet shrink-0 hover:!border-danger/50 hover:!text-danger"
                  onClick={() => removeMedia(voiceNote)}
                  aria-label="Remove voice note"
                >
                  <Trash2 size={14} /> Remove
                </button>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <p className="text-sm text-steel leading-relaxed flex-1">
                  Ucapkan sesuatu yang tak mungkin tersimpan di halaman — sebuah tawa, sebuah jeda,
                  atau nada suaramu di usia yang tepat ini. Hingga dua menit.
                </p>
                <button className="btn-quiet shrink-0" onClick={startRecording}>
                  <Mic size={14} /> Rekam Suaramu
                </button>
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button className="btn-quiet" onClick={() => setShowPrompts((s) => !s)}>
              Bahan renungan
            </button>
            <button className="btn-quiet" onClick={() => fileRef.current?.click()} disabled={uploading}>
              <ImagePlus size={14} /> {uploading ? 'Mengunggah…' : 'Lampirkan foto'}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                uploadPhotos(e.target.files);
                e.target.value = '';
              }}
            />
            <button className="btn-quiet" onClick={() => setPreviewOpen(true)}>
              Pratinjau
            </button>
            <button className="btn-gold ml-auto" onClick={() => setConfirmOpen(true)}>
              <Lock size={14} /> Segelkan Surat Ini
            </button>
          </div>

          {showPrompts && (
            <div className="card-surface mt-6 p-6 animate-fade-in">
              <p className="eyebrow mb-4">Jika halaman terasa kosong</p>
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {PROMPTS.map((p) => (
                  <li key={p}>
                    <button
                      className="text-left text-sm text-steel transition-colors hover:text-gold"
                      onClick={() => {
                        dirtyRef.current = true;
                        setContent((c) => (c ? `${c}\n\n${p}\n` : `${p}\n`));
                        editorRef.current?.focus();
                      }}
                    >
                      {p}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {images.length > 0 && (
            <div className="mt-6 grid grid-cols-3 sm:grid-cols-5 gap-3">
              {images.map((m) => (
                <div key={m.id} className="group relative aspect-square overflow-hidden rounded-sm border border-ink-border">
                  <img src={mediaList([m])[0]} alt="Attachment" className="h-full w-full object-cover" />
                  <button
                    onClick={() => removeMedia(m)}
                    className="absolute right-1.5 top-1.5 hidden group-hover:flex rounded-full bg-ink/85 p-1 text-ivory hover:text-danger transition-colors"
                    aria-label="Hapus foto"
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="pb-16" />
        </div>
      </main>

      <SiteFooter />

      <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} title="Pratinjau" wide>
        <div className="letter-paper rounded-md p-8 font-serif text-[17px] leading-[1.8] whitespace-pre-wrap max-h-[50vh] overflow-y-auto">
          {content || 'Belum ada yang ditulis.'}
        </div>
        {voiceNote && (
          <div className="mt-4">
            <p className="field-label">Voice note</p>
            <audio controls src={voiceNote.signedUrl ?? voiceNote.preview} className="w-full" />
          </div>
        )}
        {images.length > 0 && (
          <div className="mt-4 grid grid-cols-4 gap-2">
            {images.map((m) => (
              <img key={m.id} src={mediaList([m])[0]} alt="Attachment" className="aspect-square w-full rounded-sm object-cover" />
            ))}
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={sealLetter}
        busy={sealing}
        title="Sudah siap menitipkan ini semua?"
        body="Setelah disegel, surat, foto, dan rekaman suaramu tidak dapat disunting, diputar ulang, atau ditarik kembali oleh siapa pun — termasuk dirimu sendiri — hingga kapsul terbuka di hari yang telah ditetapkan. Ini tidak bisa dibatalkan."
        confirmLabel="Segelkan Selamanya"
      />
    </div>
  );
}
