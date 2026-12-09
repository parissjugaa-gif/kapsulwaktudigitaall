import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowLeft, Bell, MailCheck, MessageSquare, ShieldAlert } from 'lucide-react';
import { supabase, Capsule } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { StarsBackground, formatDateTime } from '@/components/Atmosphere';
import { SiteNav } from '@/components/Layout';
import { Spinner } from '@/components/Modal';

type LogRow = {
  id: string;
  capsule_id: string | null;
  channel: string;
  event_type: string;
  delivery_status: string;
  sent_at: string | null;
  error_message: string | null;
  created_at: string;
};

export default function Admin() {
  const { profile } = useAuth();
  const [capsules, setCapsules] = useState<Capsule[] | null>(null);
  const [logs, setLogs] = useState<LogRow[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [{ data: caps }, { data: lg }] = await Promise.all([
        supabase.from('capsules').select('*').order('created_at', { ascending: false }).limit(50),
        supabase
          .from('notification_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50),
      ]);
      setCapsules(caps ?? []);
      setLogs(lg ?? []);
      setLoading(false);
    })();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-ink">
        <StarsBackground />
        <SiteNav />
        <Spinner label="Verifying credentials…" />
      </div>
    );
  }

  if (!profile?.is_admin) {
    return (
      <div className="min-h-screen bg-ink">
        <StarsBackground />
        <SiteNav />
        <div className="container-page pt-40 pb-24 max-w-md text-center">
          <ShieldAlert size={28} className="mx-auto text-danger" />
          <h1 className="heading-md mt-6">Restricted.</h1>
          <p className="mt-4 text-steel">This area is reserved for administrators.</p>
          <Link to="/dashboard" className="btn-ghost mt-8">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const totalSealed = capsules?.length ?? 0;

  return (
    <div className="grain min-h-screen bg-ink">
      <StarsBackground />
      <SiteNav />

      <main className="relative pt-28 pb-8">
        <div className="container-page">
          <Link to="/dashboard" className="inline-flex items-center gap-2 text-sm text-steel hover:text-ivory transition-colors">
            <ArrowLeft size={15} /> Dashboard
          </Link>

          <div className="mt-8 animate-rise-in">
            <p className="eyebrow mb-3">Administration</p>
            <h1 className="heading-lg">The control room.</h1>
            <div className="mt-4 rounded-sm border border-gold/30 bg-gold-faint px-4 py-3 text-sm text-ivory/85 max-w-2xl">
              <ShieldAlert size={15} className="mr-2 inline text-gold" />
              Private letter content is never accessible here — by design, at the database level.
              Admins see operational metadata only.
            </div>
          </div>

          {/* Capsules */}
          <section className="mt-12">
            <h2 className="font-serif text-2xl text-ivory flex items-center gap-3">
              <Activity size={18} className="text-gold" /> Capsules
            </h2>
            {capsules?.length === 0 ? (
              <p className="mt-4 text-sm text-steel">No capsules exist yet.</p>
            ) : (
              <div className="card-surface mt-5 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-ink-border text-[10px] uppercase tracking-[0.14em] text-steel-dim">
                      <th className="px-5 py-3 font-medium">Title</th>
                      <th className="px-5 py-3 font-medium">Opening</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                      <th className="px-5 py-3 font-medium">Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(capsules ?? []).map((c) => (
                      <tr key={c.id} className="border-b border-ink-border/40 last:border-0">
                        <td className="px-5 py-3.5 text-ivory">{c.title}</td>
                        <td className="px-5 py-3.5 text-steel">{formatDateTime(c.opening_at, c.timezone)}</td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[10px] uppercase tracking-[0.12em] ${
                              c.status === 'active'
                                ? 'border-success/40 text-success'
                                : 'border-ink-border text-steel'
                            }`}
                          >
                            {c.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-steel-dim">{formatDateTime(c.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Notification logs */}
          <section className="mt-14">
            <h2 className="font-serif text-2xl text-ivory flex items-center gap-3">
              <Bell size={18} className="text-gold" /> Notification Logs
            </h2>
            {logs?.length === 0 ? (
              <p className="mt-4 text-sm text-steel">
                No notifications have been dispatched yet. When the opening day of a capsule arrives,
                the scheduled worker records every delivery attempt here.
              </p>
            ) : (
              <div className="card-surface mt-5 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-ink-border text-[10px] uppercase tracking-[0.14em] text-steel-dim">
                      <th className="px-5 py-3 font-medium">Channel</th>
                      <th className="px-5 py-3 font-medium">Event</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                      <th className="px-5 py-3 font-medium">When</th>
                      <th className="px-5 py-3 font-medium">Error</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(logs ?? []).map((l) => (
                      <tr key={l.id} className="border-b border-ink-border/40 last:border-0">
                        <td className="px-5 py-3.5">
                          <span className="inline-flex items-center gap-2 text-ivory">
                            {l.channel === 'email' ? <MailCheck size={14} className="text-gold" /> : <MessageSquare size={14} className="text-gold" />}
                            {l.channel}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-steel">{l.event_type}</td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[10px] uppercase tracking-[0.12em] ${
                              l.delivery_status === 'sent'
                                ? 'border-success/40 text-success'
                                : l.delivery_status === 'failed'
                                  ? 'border-danger/50 text-danger'
                                  : 'border-ink-border text-steel'
                            }`}
                          >
                            {l.delivery_status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-steel-dim">{formatDateTime(l.created_at)}</td>
                        <td className="px-5 py-3.5 text-steel-dim max-w-[16rem] truncate">{l.error_message ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Integrations status */}
          <section className="mt-14 pb-16 grid gap-4 md:grid-cols-2">
            <div className="card-surface p-6">
              <h3 className="font-serif text-xl text-ivory flex items-center gap-3">
                <MailCheck size={17} className="text-gold" /> Email (Resend)
              </h3>
              <p className="mt-3 text-sm text-steel leading-relaxed">
                The opening-day email worker runs automatically on schedule. If the RESEND_API_KEY
                secret is not configured, delivery attempts are logged as failed rather than
                silently skipped — no fake successes.
              </p>
            </div>
            <div className="card-surface p-6">
              <h3 className="font-serif text-xl text-ivory flex items-center gap-3">
                <MessageSquare size={17} className="text-gold" /> WhatsApp Business
              </h3>
              <p className="mt-3 text-sm text-steel leading-relaxed">
                Optional channel, opt-in per participant. Requires WHATSAPP_TOKEN and
                WHATSAPP_PHONE_ID secrets. Without them, attempts are logged and retried — never
                simulated.
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
