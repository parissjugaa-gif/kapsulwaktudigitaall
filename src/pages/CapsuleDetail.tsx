import { useEffect, useState, useCallback } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Feather,
  Lock,
  LogOut,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { supabase, Capsule } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/components/Toast';
import {
  StarsBackground,
  useServerCountdown,
  formatDateTime,
  formatDate,
} from '@/components/Atmosphere';
import { SiteNav, SiteFooter } from '@/components/Layout';
import { Spinner, Modal, ConfirmModal } from '@/components/Modal';
import { Field } from './auth/AuthShell';

type Roster = {
  member_id: string;
  display_name: string;
  joined_at: string;
  submission_status: string;
  public_name_consent: boolean;
};

function CountdownBlock({ capsule }: { capsule: Capsule }) {
  const { parts, opened } = useServerCountdown(capsule.opening_at);

  if (opened) return null;

  const units = parts
    ? [
        { label: 'DAYS', value: parts.days },
        { label: 'HOURS', value: parts.hours },
        { label: 'MINUTES', value: parts.minutes },
        { label: 'SECONDS', value: parts.seconds },
      ]
    : null;

  return (
    <div className="card-surface relative overflow-hidden p-8 text-center animate-fade-in">
      <div
        className="absolute inset-0 opacity-60"
        style={{
          background:
            'radial-gradient(ellipse 60% 90% at 50% 0%, rgba(197,164,109,0.08), transparent 70%)',
        }}
      />
      <p className="eyebrow relative">Until we meet again</p>
      <p className="relative mt-3 text-steel text-sm">
        Every day brings us closer to the moment we return.
      </p>
      {units ? (
        <div className="relative mt-8 grid grid-cols-4 gap-3 max-w-lg mx-auto">
          {units.map((u) => (
            <div key={u.label} className="rounded-sm border border-ink-border bg-ink px-2 py-5">
              <p className="font-serif text-3xl md:text-5xl text-ivory tabular-nums">
                {String(u.value).padStart(2, '0')}
              </p>
              <p className="mt-2 text-[10px] tracking-[0.2em] text-gold-muted">{u.label}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="relative mt-8 flex justify-center">
          <div className="h-7 w-7 rounded-full border-2 border-gold/25 border-t-gold animate-spin" />
        </div>
      )}
    </div>
  );
}

function RosterModal({
  open,
  onClose,
  capsuleId,
  isOwner,
}: {
  open: boolean;
  onClose: () => void;
  capsuleId: string;
  isOwner: boolean;
}) {
  const toast = useToast();
  const [roster, setRoster] = useState<Roster[] | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('capsule_roster', { p_capsule_id: capsuleId });
    if (error) {
      toast('error', 'Could not load the participant list.');
      setRoster([]);
      return;
    }
    setRoster(data as Roster[]);
  }, [capsuleId, toast]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  async function removeMember(memberId: string) {
    const { error } = await supabase.from('capsule_members').delete().eq('id', memberId);
    if (error) {
      toast('error', 'Only members who have not sealed a letter can be removed.');
      return;
    }
    toast('success', 'Participant removed.');
    load();
  }

  return (
    <Modal open={open} onClose={onClose} title="Participants" wide>
      {roster === null ? (
        <Spinner />
      ) : roster.length === 0 ? (
        <p className="text-steel text-sm">No participants yet.</p>
      ) : (
        <ul className="divide-y divide-ink-border/60">
          {roster.map((r) => (
            <li key={r.member_id} className="flex items-center justify-between gap-4 py-3.5">
              <div>
                <p className="text-ivory text-sm">{r.display_name}</p>
                <p className="text-[12px] text-steel-dim">
                  Joined {formatDate(r.joined_at)}
                  {r.public_name_consent ? ' · will appear on the Memory Wall' : ''}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`rounded-full border px-3 py-1 text-[10px] uppercase tracking-[0.14em] ${
                    r.submission_status === 'sealed'
                      ? 'border-gold/35 text-gold'
                      : 'border-ink-border text-steel'
                  }`}
                >
                  {r.submission_status === 'sealed' ? 'Sealed' : 'Writing'}
                </span>
                {isOwner && r.submission_status !== 'sealed' && (
                  <button
                    className="text-[11px] uppercase tracking-wider text-steel hover:text-danger transition-colors"
                    onClick={() => removeMember(r.member_id)}
                  >
                    Remove
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

function SettingsModal({
  open,
  onClose,
  capsule,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  capsule: Capsule;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [title, setTitle] = useState(capsule.title);
  const [description, setDescription] = useState(capsule.description);
  const [openDate, setOpenDate] = useState(capsule.opening_at.slice(0, 10));
  const [openTime, setOpenTime] = useState(capsule.opening_at.slice(11, 16));
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const utcInstant = toUtcInstant(openDate, openTime, capsule.timezone);
    const { error } = await supabase
      .from('capsules')
      .update({
        title: title.trim() || capsule.title,
        description: description.trim(),
        opening_at: utcInstant,
      })
      .eq('id', capsule.id);
    setBusy(false);
    if (error) {
      toast(
        'error',
        error.message.includes('sealed')
          ? 'Letters are already sealed — the opening date is now locked.'
          : error.message
      );
      return;
    }
    toast('success', 'Capsule settings updated. Participants will see the change.');
    onSaved();
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title="Capsule settings">
      <div className="space-y-5">
        <Field label="Capsule title" value={title} onChange={setTitle} />
        <label className="block">
          <span className="field-label">Description</span>
          <textarea
            className="field-input min-h-[80px] resize-y"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={600}
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Opening date" type="date" value={openDate} onChange={setOpenDate} />
          <Field label="Opening time" type="time" value={openTime} onChange={setOpenTime} />
        </div>
        <p className="text-[12px] text-steel-dim leading-relaxed">
          The opening moment can only be changed while no letter is sealed. Changes are announced
          to participants and recorded for transparency.
        </p>
        <button className="btn-gold w-full" onClick={save} disabled={busy}>
          {busy ? 'Saving…' : 'Save Settings'}
        </button>
      </div>
    </Modal>
  );
}

export default function CapsuleDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [capsule, setCapsule] = useState<Capsule | null>(null);
  const [isMember, setIsMember] = useState<boolean | null>(null);
  const [myStatus, setMyStatus] = useState<'draft' | 'sealed' | null>(null);
  const [stats, setStats] = useState<{ participant_count: number; sealed_count: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    const [{ data: cap, error }, { data: mem }] = await Promise.all([
      supabase.from('capsules').select('*').eq('id', id).maybeSingle(),
      supabase
        .from('capsule_members')
        .select('submission_status')
        .eq('capsule_id', id)
        .eq('user_id', user!.id)
        .maybeSingle(),
    ]);
    if (error || !cap) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    setCapsule(cap);
    setIsMember(!!mem);
    setMyStatus(mem?.submission_status ?? null);

    const { data: s } = await supabase.rpc('capsule_stats', { p_capsule_id: id });
    if (s && s.length > 0) setStats(s[0]);
    setLoading(false);
  }, [id, user]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  if (loading) {
    return (
      <div className="grain min-h-screen bg-ink">
        <StarsBackground />
        <SiteNav />
        <Spinner label="Unsealing the capsule door…" />
      </div>
    );
  }

  if (notFound || !capsule) {
    return (
      <div className="grain min-h-screen bg-ink">
        <StarsBackground />
        <SiteNav />
        <div className="container-page pt-40 pb-24 max-w-md text-center">
          <h1 className="heading-md">Capsule not found.</h1>
          <p className="mt-4 text-steel">This capsule does not exist, or you are not part of it.</p>
          <Link to="/dashboard" className="btn-ghost mt-8">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const isOwner = capsule.owner_id === user?.id;
  const opened = new Date(capsule.opening_at) <= new Date();
  const inviteUrl = `${window.location.origin}/join/${capsule.invitation_code}`;

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      toast('success', 'Invitation link copied. Send it to your people.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast('error', 'Could not copy the link. Copy it manually from the field below.');
    }
  }

  async function leaveCapsule() {
    const { error } = await supabase
      .from('capsule_members')
      .delete()
      .eq('capsule_id', capsule!.id)
      .eq('user_id', user!.id);
    setLeaveOpen(false);
    if (error) {
      toast('error', 'You cannot leave after sealing your letter.');
      return;
    }
    toast('success', 'You have left the capsule.');
    navigate('/dashboard');
  }

  return (
    <div className="grain min-h-screen bg-ink">
      <StarsBackground />
      <SiteNav />

      <main className="relative pt-28 pb-8">
        <div className="container-page max-w-4xl">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 text-sm text-steel hover:text-ivory transition-colors"
          >
            <ArrowLeft size={15} /> Dashboard
          </Link>

          <header className="mt-8 animate-rise-in">
            <p className="eyebrow mb-4">
              {isOwner ? 'Created by you' : 'A shared time capsule'}
            </p>
            <h1 className="heading-lg text-balance">{capsule.title}</h1>
            {capsule.description && (
              <p className="mt-4 max-w-2xl text-steel leading-relaxed">{capsule.description}</p>
            )}
            <div className="mt-6 flex flex-wrap gap-x-8 gap-y-2 text-[13px] text-steel-dim">
              <span>Sealed on {formatDate(capsule.created_at)}</span>
              <span>
                Opens {formatDateTime(capsule.opening_at, capsule.timezone)} · {capsule.timezone}
              </span>
              {stats && (
                <span>
                  {stats.participant_count} participant{stats.participant_count === 1 ? '' : 's'} ·{' '}
                  {stats.sealed_count} letter{stats.sealed_count === 1 ? '' : 's'} sealed
                </span>
              )}
            </div>
          </header>

          <div className="mt-10 space-y-6">
            <CountdownBlock capsule={capsule} />

            {/* MY LETTER */}
            <div className="card-surface p-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div>
                  <h2 className="font-serif text-2xl text-ivory">Dear Future Me.</h2>
                  <p className="mt-2 text-sm text-steel max-w-md leading-relaxed">
                    {myStatus === 'sealed'
                      ? 'Your letter is sealed. It will remain untouched — even from you — until the capsule opens.'
                      : opened
                        ? 'The capsule has opened.'
                        : 'Your letter is waiting to be written. Take your time; drafts save automatically.'}
                  </p>
                </div>
                {opened ? (
                  <Link to={`/capsule/${capsule.id}/open`} className="btn-gold shrink-0">
                    Open My Letter <ArrowRight size={15} />
                  </Link>
                ) : myStatus === 'sealed' ? (
                  <span className="inline-flex items-center gap-2 rounded-full border border-gold/35 px-5 py-2.5 text-[12px] uppercase tracking-[0.14em] text-gold shrink-0">
                    <Lock size={13} /> Sealed
                  </span>
                ) : (
                  <Link to={`/capsule/${capsule.id}/write`} className="btn-gold shrink-0">
                    <Feather size={15} /> {myStatus === null ? 'Start Writing' : 'Continue Writing'}
                  </Link>
                )}
              </div>

              {stats && !opened && (
                <div className="mt-6 border-t border-ink-border/60 pt-5">
                  <div className="flex items-center justify-between text-[12px] text-steel-dim">
                    <span>Letters sealed</span>
                    <span className="tabular-nums">
                      {stats.sealed_count} of {stats.participant_count}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-3">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-gold-muted to-gold transition-all duration-1000"
                      style={{
                        width: `${stats.participant_count ? (stats.sealed_count / stats.participant_count) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* OWNER PANEL */}
            {isOwner && (
              <div className="card-surface p-8">
                <div className="flex items-center gap-3">
                  <ShieldCheck size={18} className="text-gold" />
                  <h2 className="font-serif text-2xl text-ivory">Creator's Desk</h2>
                </div>
                <p className="mt-3 text-sm text-steel max-w-xl leading-relaxed">
                  Share one invitation link with the whole group. You can see who has joined and
                  whether letters are sealed — never what is inside them. Your own letter follows
                  the same privacy rules as everyone else's.
                </p>

                <div className="mt-6 flex items-center gap-2 rounded-sm border border-ink-border bg-ink px-4 py-3">
                  <span className="flex-1 truncate text-sm text-steel">{inviteUrl}</span>
                  <button
                    onClick={copyInvite}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-gold/40 px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] text-gold transition-colors hover:bg-gold-faint"
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button className="btn-quiet" onClick={() => setRosterOpen(true)}>
                    <Users size={14} /> Participants
                  </button>
                  <button className="btn-quiet" onClick={() => setSettingsOpen(true)}>
                    <Settings size={14} /> Capsule Settings
                  </button>
                </div>
              </div>
            )}

            {/* MEMBER LEAVE */}
            {!isOwner && myStatus === 'draft' && (
              <div className="card-surface p-6 flex items-center justify-between gap-4">
                <p className="text-sm text-steel">
                  You can leave this capsule any time before you seal your letter.
                </p>
                <button className="btn-quiet shrink-0" onClick={() => setLeaveOpen(true)}>
                  <LogOut size={14} /> Leave Capsule
                </button>
              </div>
            )}
          </div>
          <div className="pb-16" />
        </div>
      </main>

      <SiteFooter />

      <RosterModal
        open={rosterOpen}
        onClose={() => setRosterOpen(false)}
        capsuleId={capsule.id}
        isOwner={isOwner}
      />
      {settingsOpen && (
        <SettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          capsule={capsule}
          onSaved={load}
        />
      )}
      <ConfirmModal
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        onConfirm={leaveCapsule}
        title="Leave this capsule?"
        body="Your draft letter will be removed with your membership. Once you leave, you will need a new invitation to return."
        confirmLabel="Leave Capsule"
        danger
      />
    </div>
  );
}

function toUtcInstant(date: string, time: string, tz: string): string {
  const naive = `${date}T${time}:00`;
  const guess = new Date(`${naive}Z`);
  let offsetMs = guess.getTime() - new Date(guess.toLocaleString('en-US', { timeZone: tz })).getTime();
  const adjusted = new Date(guess.getTime() - offsetMs);
  offsetMs = guess.getTime() - new Date(adjusted.toLocaleString('en-US', { timeZone: tz })).getTime();
  return new Date(guess.getTime() - offsetMs).toISOString();
}
