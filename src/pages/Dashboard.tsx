import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Feather,
  Inbox,
  Lock,
  LogOut,
  Mail,
  PenLine,
  Plus,
  Shield,
  Unlock,
  User,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useMyCapsules, CapsuleWithRole } from '@/lib/capsules';
import { StarsBackground, useServerCountdown, formatDateTime } from '@/components/Atmosphere';
import { SiteNav, SiteFooter } from '@/components/Layout';
import { Spinner, EmptyState, Modal } from '@/components/Modal';
import { Field } from '@/pages/auth/AuthShell';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/components/Toast';

function CapsuleCard({ c }: { c: CapsuleWithRole }) {
  const { parts, opened } = useServerCountdown(c.opening_at);
  const sealed = c.submission_status === 'sealed';

  const statusLine = opened
    ? 'Telah terbuka — suratmu menunggu'
    : sealed
      ? 'Tersiegel — menanti hari pembukaan'
      : 'Surat sedang ditulis';

  return (
    <Link
      to={`/capsule/${c.id}`}
      className="card-surface group block p-6 transition-all duration-500 hover:border-gold/40 hover:shadow-[0_20px_50px_-20px_rgba(0,0,0,0.7)]"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow">{c.role === 'owner' ? 'Created by you' : 'Joined capsule'}</p>
          <h3 className="mt-2 font-serif text-2xl text-ivory group-hover:text-gold-soft transition-colors">
            {c.title}
          </h3>
        </div>
        <span
          className={`mt-1 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] uppercase tracking-[0.14em] ${
            opened
              ? 'border-success/40 text-success'
              : sealed
                ? 'border-gold/35 text-gold'
                : 'border-ink-border text-steel'
          }`}
        >
          {opened ? <Unlock size={11} /> : <Lock size={11} />}
          {opened ? 'Terbuka' : sealed ? 'Tersiegel' : 'Draf'}
        </span>
      </div>
      {c.description && (
        <p className="mt-3 line-clamp-2 text-sm text-steel leading-relaxed">{c.description}</p>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-ink-border/60 pt-4">
        <span className="text-[12px] text-steel-dim">{statusLine}</span>
        {opened ? (
          <span className="text-[12px] uppercase tracking-[0.14em] text-success inline-flex items-center gap-1.5">
            Baca suratmu <ArrowRight size={13} />
          </span>
        ) : parts ? (
          <span className="text-[12px] tabular-nums text-gold/90">
            {parts.days} hari {parts.hours} jam {parts.minutes} mnt lagi
          </span>
        ) : null}
      </div>
      <p className="mt-3 text-[11px] text-steel-dim">
        Terbuka {formatDateTime(c.opening_at, c.timezone)} · {c.timezone}
      </p>
    </Link>
  );
}

function ProfileModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { profile, refreshProfile } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(profile?.display_name ?? '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile) setName(profile.display_name);
  }, [profile]);

  async function save() {
    setBusy(true);
    const { error } = await supabase
      .from('profiles')
      .update({ display_name: name.trim() })
      .eq('id', profile!.id);
    setBusy(false);
    if (error) {
      toast('error', 'Namamu tidak dapat disimpan.');
      return;
    }
    await refreshProfile();
    toast('success', 'Nama panggilanmu telah diperbarui.');
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title="Profilmu">
      <div className="space-y-5">
        <Field label="Nama panggilan" value={name} onChange={setName} minLength={2} />
        <div className="rounded-sm border border-ink-border bg-ink px-4 py-3 text-sm text-steel">
          <p className="inline-flex items-center gap-2">
            <Mail size={14} className="text-gold-muted" /> {profile?.email}
          </p>
        </div>
        <button className="btn-gold w-full" onClick={save} disabled={busy || name.trim().length < 2}>
          {busy ? 'Menyimpan…' : 'Simpan Perubahan'}
        </button>
      </div>
    </Modal>
  );
}

export default function Dashboard() {
  const { user, profile, signOut } = useAuth();
  const { capsules, error, reload } = useMyCapsules();
  const [profileOpen, setProfileOpen] = useState(false);

  const created = capsules?.filter((c) => c.role === 'owner').length ?? 0;
  const joined = capsules?.filter((c) => c.role === 'member').length ?? 0;
  const active = capsules?.filter((c) => !c.has_reflection && new Date(c.opening_at) > new Date()).length ?? 0;
  const opened = capsules?.filter((c) => new Date(c.opening_at) <= new Date()).length ?? 0;
  const pending = capsules?.filter((c) => c.submission_status === 'draft').length ?? 0;

  const stats = [
    { label: 'Kapsul yang kau ciptakan', value: created },
    { label: 'Kapsul yang kau ikuti', value: joined },
    { label: 'Hitung mundur berjalan', value: active },
    { label: 'Kapsul terbuka', value: opened },
    { label: 'Surat yang belum terkirim', value: pending },
  ];

  return (
    <div className="grain min-h-screen bg-ink">
      <StarsBackground />
      <SiteNav />

      <main className="relative pt-32 pb-8">
        <div className="container-page">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 animate-rise-in">
            <div>
              <p className="eyebrow mb-3">Tempat istirahat kenanganmu</p>
              <h1 className="heading-lg">Selamat datang kembali{profile?.display_name ? `, ${profile.display_name.split(' ')[0]}` : ''}.</h1>
            </div>
            <div className="flex gap-3">
              <button className="btn-quiet" onClick={() => setProfileOpen(true)}>
                <User size={14} /> Profil
              </button>
              {profile?.is_admin && (
                <Link to="/admin" className="btn-quiet">
                  <Shield size={14} /> Admin
                </Link>
              )}
              <button className="btn-quiet" onClick={() => signOut()}>
                <LogOut size={14} /> Keluar
              </button>
            </div>
          </div>

          {capsules === null ? (
            <Spinner label="Membukakan pintu brankas kenanganmu…" />
          ) : error ? (
            <div className="card-surface mt-10 border-danger/40 p-6 text-danger text-sm">{error}</div>
          ) : capsules.length === 0 ? (
            <div className="mt-12">
              <EmptyState
                title="Kisah masa depanmu belum dimulai."
                body="Buat kapsul waktu pertamamu, atau terima undangan dari seseorang yang ingin berbagi perjalanan ini bersamamu."
                actionLabel="Buat Kapsul Waktu Pertamamu"
                to="/create"
              />
              <p className="mt-6 text-center text-sm text-steel">
                Punya undangan dari teman?{' '}
                <Link to="/join" className="text-gold hover:text-gold-soft transition-colors">
                  Masukkan undanganmu di sini
                </Link>
              </p>
            </div>
          ) : (
            <>
              <div className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-5">
                {stats.map((s) => (
                  <div key={s.label} className="card-surface px-4 py-5 text-center">
                    <p className="font-serif text-3xl text-gold-soft">{s.value}</p>
                    <p className="mt-1.5 text-[10px] uppercase tracking-[0.14em] text-steel-dim leading-relaxed">
                      {s.label}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-12 grid gap-5 md:grid-cols-2">
                {capsules.map((c) => (
                  <CapsuleCard key={c.id} c={c} />
                ))}
              </div>

              <div className="mt-10 flex flex-col sm:flex-row justify-center gap-4 pb-16">
                <Link to="/create" className="btn-gold">
                  <Plus size={15} /> Kapsul Waktu Baru
                </Link>
                <Link to="/join" className="btn-ghost">
                  <Inbox size={15} /> Gabung lewat Undangan
                </Link>
              </div>
            </>
          )}
        </div>
      </main>

      <SiteFooter />
      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  );
}
