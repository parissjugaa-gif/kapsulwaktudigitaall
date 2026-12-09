import { useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, ImagePlus, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/Toast';
import { StarsBackground } from '@/components/Atmosphere';
import { SiteNav, SiteFooter } from '@/components/Layout';
import { Field } from './auth/AuthShell';

const TIMEZONES = [
  'Asia/Jakarta',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Asia/Dubai',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Australia/Sydney',
  'UTC',
];

function localDateInTz(tz: string) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz, dateStyle: 'short' }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat('en-CA', { dateStyle: 'short' }).format(new Date());
  }
}

export default function CreateCapsule() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [creatorName, setCreatorName] = useState(profile?.display_name ?? '');
  const [openDate, setOpenDate] = useState('');
  const [openTime, setOpenTime] = useState('17:00');
  const [timezone, setTimezone] = useState('Asia/Jakarta');
  const [coverPath, setCoverPath] = useState<string | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const minDate = useMemo(() => localDateInTz(timezone), [timezone]);
  const todayLabel = minDate;

  async function onCoverChange(file: File | null) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast('error', 'Gambar sampul maksimal berukuran 5 MB.');
      return;
    }
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const path = `covers/${userData.user.id}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('capsule-covers').upload(path, file, {
      contentType: file.type,
      upsert: false,
    });
    if (error) {
      toast('error', 'Gambar sampul tidak dapat diunggah.');
      return;
    }
    setCoverPath(path);
    setCoverPreview(URL.createObjectURL(file));
  }

  async function handleSubmit() {
    if (!title.trim()) {
      toast('error', 'Kapsulmu butuh sebuah judul.');
      return;
    }
    if (!creatorName.trim()) {
      toast('error', 'Tolong beri tahu kami nama untuk menyapamu.');
      return;
    }
    if (!openDate) {
      toast('error', 'Pilihlah hari ketika kapsulmu akan terbuka.');
      return;
    }
    if (openDate < todayLabel) {
      toast('error', 'Tanggal pembukaan harus di masa depan.');
      return;
    }

    setBusy(true);
    // Interpret the chosen date/time in the chosen timezone, then store as UTC instant.
    const utcInstant = toUtcInstant(openDate, openTime, timezone);

    const { data, error } = await supabase
      .from('capsules')
      .insert({
        title: title.trim(),
        description: description.trim(),
        opening_at: utcInstant,
        timezone,
        cover_image_path: coverPath,
        owner_display_name: creatorName.trim(),
      })
      .select('id')
      .single();

    if (error) {
      setBusy(false);
      toast('error', 'Kapsul tidak dapat diciptakan. Silakan coba lagi.');
      return;
    }
    toast('success', 'Kapsul waktumu telah lahir. Ajaklah orang-orangmu.');
    navigate(`/capsule/${data.id}`);
  }

  return (
    <div className="grain min-h-screen bg-ink">
      <StarsBackground />
      <SiteNav />

      <main className="relative pt-32 pb-8">
        <div className="container-page max-w-2xl">
          <Link to="/dashboard" className="inline-flex items-center gap-2 text-sm text-steel hover:text-ivory transition-colors">
            <ArrowLeft size={15} /> Kembali ke ruangmu
          </Link>

          <div className="mt-8 animate-rise-in">
            <p className="eyebrow mb-4">Buat Kapsul Waktu Bersama</p>
            <h1 className="heading-lg text-balance">Tetapkan satu momen di masa depan.</h1>
            <p className="mt-4 text-steel leading-relaxed">
              Satu kapsul, satu tanggal pembukaan, satu hitung mundur yang dinanti bersama. Setiap
              orang menulis dalam kesunyian; tidak ada yang membaca surat siapa pun hingga hari
              itu tiba.
            </p>
          </div>

          <form
            className="card-surface mt-10 space-y-6 p-6 md:p-8"
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmit();
            }}
          >
            <Field label="Judul kapsul" value={title} onChange={setTitle} placeholder="cth. Janji lima tahun kami" maxLength={120} />

            <label className="block">
              <span className="field-label">Deskripsi (opsional)</span>
              <textarea
                className="field-input min-h-[90px] resize-y"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Kapsul ini tentang apa? Untuk siapa ia dibuat?"
                maxLength={600}
              />
            </label>

            <Field label="Nama panggilanmu" value={creatorName} onChange={setCreatorName} placeholder="Cara peserta mengenalmu" />

            <div className="rounded-sm border border-ink-border bg-ink-2/60 p-5">
              <p className="eyebrow mb-4">Momen Pembukaan</p>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Tanggal pembukaan" type="date" value={openDate} onChange={setOpenDate} hint="Cakrawala bawaan: lima tahun dari hari ini" />
                <Field label="Jam pembukaan" type="time" value={openTime} onChange={setOpenTime} />
              </div>
              <label className="mt-5 block">
                <span className="field-label">Zona waktu</span>
                <select className="field-input" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                  {TIMEZONES.map((tz) => (
                    <option key={tz} value={tz} className="bg-ink-2">
                      {tz}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div>
              <span className="field-label">Gambar sampul (opsional)</span>
              {coverPreview ? (
                <div className="relative overflow-hidden rounded-sm border border-ink-border">
                  <img src={coverPreview} alt="Pratinjau sampul" className="h-40 w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => {
                      setCoverPath(null);
                      setCoverPreview(null);
                    }}
                    className="absolute right-3 top-3 rounded-full bg-ink/80 p-1.5 text-ivory hover:text-danger transition-colors"
                    aria-label="Hapus sampul"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <label className="flex cursor-pointer items-center justify-center gap-3 rounded-sm border border-dashed border-ink-border px-4 py-8 text-sm text-steel transition-colors hover:border-gold/40 hover:text-gold">
                  <ImagePlus size={18} />
              Unggah gambar sampul (maks. 5 MB)
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => onCoverChange(e.target.files?.[0] ?? null)} />
                </label>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button type="submit" className="btn-gold flex-1" disabled={busy}>
                {busy ? 'Sedang diciptakan…' : 'Buat Kapsul Waktu'}
              </button>
              <Link to="/dashboard" className="btn-ghost justify-center">
                Batal
              </Link>
            </div>
          </form>
          <div className="pb-16" />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

// Converts a wall-clock date+time in a timezone to the exact UTC instant.
function toUtcInstant(date: string, time: string, tz: string): string {
  const naive = `${date}T${time}:00`;
  const guess = new Date(`${naive}Z`);
  let offsetMs = guess.getTime() - new Date(guess.toLocaleString('en-US', { timeZone: tz })).getTime();
  const adjusted = new Date(guess.getTime() - offsetMs);
  offsetMs = guess.getTime() - new Date(adjusted.toLocaleString('en-US', { timeZone: tz })).getTime();
  return new Date(guess.getTime() - offsetMs).toISOString();
}
