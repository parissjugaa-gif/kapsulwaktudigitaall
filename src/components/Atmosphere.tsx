import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export function StarsBackground() {
  const stars = useMemo(
    () =>
      Array.from({ length: 90 }, (_, i) => ({
        id: i,
        top: Math.random() * 100,
        left: Math.random() * 100,
        size: Math.random() < 0.85 ? 1 : 2,
        delay: Math.random() * 6,
        duration: 3 + Math.random() * 5,
      })),
    []
  );

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 90% 60% at 50% -10%, rgba(30,43,66,0.55), transparent 65%), radial-gradient(ellipse 60% 45% at 85% 100%, rgba(197,164,109,0.06), transparent 70%)',
        }}
      />
      {stars.map((s) => (
        <div
          key={s.id}
          className="absolute rounded-full bg-ivory animate-twinkle"
          style={{
            top: `${s.top}%`,
            left: `${s.left}%`,
            width: s.size,
            height: s.size,
            animationDelay: `${s.delay}s`,
            animationDuration: `${s.duration}s`,
          }}
        />
      ))}
      <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-ink to-transparent" />
    </div>
  );
}

// Server-authoritative countdown. Uses the database clock, never the device clock.
export function useServerCountdown(openingAt: string | null) {
  const { user } = useAuth();
  const [remaining, setRemaining] = useState<number | null>(null);
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    if (!openingAt) return;
    let cancelled = false;
    let interval: number | undefined;
    let offset = 0;

    const tick = () => {
      if (cancelled) return;
      const serverNow = Date.now() + offset;
      const diff = new Date(openingAt).getTime() - serverNow;
      if (diff <= 0) {
        setRemaining(0);
        setOpened(true);
        if (interval) window.clearInterval(interval);
      } else {
        setRemaining(diff);
      }
    };

    (async () => {
      const { data, error } = await supabase.rpc('server_now');
      if (!cancelled && !error && data) {
        offset = new Date(data).getTime() - Date.now();
        tick();
        interval = window.setInterval(tick, 1000);
      }
    })();

    return () => {
      cancelled = true;
      if (interval) window.clearInterval(interval);
    };
  }, [openingAt, user]);

  const parts = useMemo(() => {
    if (remaining === null) return null;
    const total = Math.max(0, Math.floor(remaining / 1000));
    return {
      days: Math.floor(total / 86400),
      hours: Math.floor((total % 86400) / 3600),
      minutes: Math.floor((total % 3600) / 60),
      seconds: total % 60,
    };
  }, [remaining]);

  return { remaining, parts, opened };
}

export function formatDateTime(iso: string, timezone?: string) {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: timezone || undefined,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatDate(iso: string) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(new Date(iso));
}
