import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Users, CalendarDays, Clock } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/Toast';
import { StarsBackground, formatDateTime } from '@/components/Atmosphere';
import { SiteNav } from '@/components/Layout';
import { Spinner } from '@/components/Modal';

type InvitationInfo = {
  capsule_id: string;
  title: string;
  description: string;
  creator_name: string;
  opening_at: string;
  timezone: string;
  participant_count: number;
  is_active: boolean;
};

export default function JoinCapsule() {
  const params = useParams<{ code?: string }>();
  const code = params.code;
  const [manualCode, setManualCode] = useState('');
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [info, setInfo] = useState<InvitationInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [invalid, setInvalid] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [publicConsent, setPublicConsent] = useState(true);
  const [photosConsent, setPhotosConsent] = useState(true);
  const [emailConsent, setEmailConsent] = useState(true);
  const [waConsent, setWaConsent] = useState(false);
  const [busy, setBusy] = useState(false);

  const resolve = useCallback(async () => {
    if (!code) {
      setInvalid(true);
      setLoading(false);
      return;
    }
    const { data, error } = await supabase.rpc('resolve_invitation', { p_code: code });
    setLoading(false);
    if (error || !data || data.length === 0 || !data[0].is_active) {
      setInvalid(true);
      return;
    }
    setInfo(data[0]);
  }, [code]);

  useEffect(() => {
    resolve();
  }, [resolve]);

  useEffect(() => {
    if (profile) setDisplayName(profile.display_name || '');
  }, [profile]);

  if (loading) {
    return (
      <div className="grain min-h-screen bg-ink">
        <StarsBackground />
        <SiteNav />
        <Spinner label="Membaca undangan…" />
      </div>
    );
  }

  if (invalid || !info) {
    return (
      <div className="grain min-h-screen bg-ink">
        <StarsBackground />
        <SiteNav />
        <div className="container-page pt-40 pb-24 max-w-md text-center animate-fade-in">
          <h1 className="heading-md text-danger">Undangan ini tidak sah.</h1>
          <p className="mt-4 text-steel leading-relaxed">
            Tautannya mungkin telah kedaluwarsa, dicabut, atau salah ketik. Jika kamu memiliki
            kode undangan, kamu bisa memasukkannya di bawah.
          </p>
          <form
            className="mt-8 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (manualCode.trim()) navigate(`/join/${manualCode.trim().toUpperCase()}`);
            }}
          >
            <input
              className="field-input flex-1"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="FYFN-XXXXXXXX"
            />
            <button type="submit" className="btn-gold !px-5">
              Coba
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!user) {
    const target = `/join/${code}`;
    return (
      <div className="grain min-h-screen bg-ink">
        <StarsBackground />
        <SiteNav />
        <div className="container-page pt-40 pb-24 max-w-lg text-center animate-fade-in">
          <p className="eyebrow mb-4">Sebuah undangan untukmu</p>
          <h1 className="heading-md text-balance">
            Kamu diundang ke “{info.title}”.
          </h1>
          <p className="mt-5 text-steel leading-relaxed">
            Masuk atau buat akun untuk menerimanya. Suratmu kelak akan tersiegel rapat di dalam.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3">
            <Link to={`/signin?next=${encodeURIComponent(target)}`} className="btn-gold">
              Masuk
            </Link>
            <Link to={`/signup?next=${encodeURIComponent(target)}`} className="btn-ghost">
              Buat Akun
            </Link>
          </div>
        </div>
      </div>
    );
  }

  async function handleJoin() {
    if (!code) return;
    if (displayName.trim().length < 2) {
      toast('error', 'Tuliskan nama yang ingin menjadi panggilanmu.');
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.rpc('join_capsule', {
      p_code: code,
      p_display_name: displayName.trim(),
      p_public_name_consent: publicConsent,
      p_email_consent: emailConsent,
      p_whatsapp_consent: waConsent,
      p_public_photos_consent: photosConsent,
    });
    setBusy(false);
    if (error) {
      toast('error', error.message);
      return;
    }
    if (whatsapp.trim()) {
      await supabase.from('notification_preferences').upsert({
        email: user!.email ?? '',
        phone_number: whatsapp.trim(),
        whatsapp_enabled: waConsent,
        email_enabled: emailConsent,
      });
    }
    toast('success', 'Kamu telah bergabung. Suratmu menunggu untuk ditulis.');
    navigate(`/capsule/${data}`);
  }

  return (
    <div className="grain min-h-screen bg-ink">
      <StarsBackground />
      <SiteNav />

      <main className="relative pt-32 pb-8">
        <div className="container-page max-w-xl">
          <div className="animate-rise-in">
            <p className="eyebrow mb-4">Undangan dari {info.creator_name}</p>
            <h1 className="heading-lg text-balance">{info.title}</h1>
            {info.description && (
              <p className="mt-5 text-steel leading-relaxed">{info.description}</p>
            )}
          </div>

          <div className="card-surface mt-8 grid grid-cols-3 divide-x divide-ink-border text-center">
            <div className="px-3 py-5">
              <CalendarDays size={16} className="mx-auto text-gold" />
              <p className="mt-2 text-[12px] text-steel leading-snug">{formatDateTime(info.opening_at, info.timezone)}</p>
            </div>
            <div className="px-3 py-5">
              <Clock size={16} className="mx-auto text-gold" />
              <p className="mt-2 text-[12px] text-steel">{info.timezone}</p>
            </div>
            <div className="px-3 py-5">
              <Users size={16} className="mx-auto text-gold" />
              <p className="mt-2 text-[12px] text-steel">{info.participant_count} peserta</p>
            </div>
          </div>

          <form
            className="card-surface mt-6 space-y-6 p-6 md:p-8"
            onSubmit={(e) => {
              e.preventDefault();
              handleJoin();
            }}
          >
            <p className="font-serif text-2xl text-ivory">Gabung ke dalam kapsul ini?</p>

            <label className="block">
              <span className="field-label">Display name</span>
              <input
                className="field-input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Nama yang akan dilihat kelompokmu"
                required
                minLength={2}
                maxLength={60}
              />
            </label>

            <label className="block">
              <span className="field-label">Nomor WhatsApp (opsional)</span>
              <input
                className="field-input"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="+62 812 3456 7890"
                type="tel"
              />
            </label>

            <div className="space-y-3 text-sm">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={emailConsent}
                  onChange={(e) => setEmailConsent(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#C5A46D]"
                />
                <span className="text-steel leading-relaxed">
                  Kirimi aku email saat kapsul terbuka — <span className="text-ivory/80">{user.email}</span>
                </span>
              </label>
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={waConsent}
                  onChange={(e) => setWaConsent(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#C5A46D]"
                />
                <span className="text-steel leading-relaxed">Kirimi aku pesan WhatsApp di hari pembukaan</span>
              </label>
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={publicConsent}
                  onChange={(e) => setPublicConsent(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#C5A46D]"
                />
                <span className="text-steel leading-relaxed">
                  Tampilkan nama panggilanku di Tembok Kenangan setelah kapsul terbuka
                  <span className="block text-[12px] text-steel-dim mt-1">
                    Suratmu tetap menjadi milikmu seorang. Izin ini hanya menentukan apakah namamu
                    muncul saat tembok itu terungkap.
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={photosConsent}
                  onChange={(e) => setPhotosConsent(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#C5A46D]"
                />
                <span className="text-steel leading-relaxed">
                  Bagikan foto-foto dari suratku di Tembok Kenangan setelah kapsul terbuka
                  <span className="block text-[12px] text-steel-dim mt-1">
                    Hanya foto — kata-kata dan rekaman suaramu tidak pernah dibagikan. Butuh izin
                    nama di atas.
                  </span>
                </span>
              </label>
            </div>

            <button type="submit" className="btn-gold w-full" disabled={busy}>
              {busy ? 'Mengukuhkan tempatmu…' : <>Terima Undangan <ArrowRight size={15} /></>}
            </button>
            <p className="flex items-center justify-center gap-2 text-[12px] text-steel-dim">
              <CheckCircle2 size={13} className="text-success" /> Bergabung sebagai {user.email}
            </p>
          </form>
          <div className="pb-16" />
        </div>
      </main>
    </div>
  );
}
