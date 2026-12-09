import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { Menu, X, Mail, Inbox } from 'lucide-react';
import { useAuth } from '@/lib/auth';

export function Wordmark({ small }: { small?: boolean }) {
  return (
    <Link to="/" className="group inline-flex flex-col leading-none">
      <span
        className={`font-serif tracking-[0.22em] text-ivory transition-colors group-hover:text-gold-soft ${
          small ? 'text-base' : 'text-lg'
        }`}
      >
        LIMA TAHUN
      </span>
      <span className="text-[9px] uppercase tracking-widest2 text-gold-muted mt-1">
        Dari Sekarang
      </span>
    </Link>
  );
}

export function SiteNav() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `text-[12px] uppercase tracking-[0.16em] transition-colors duration-300 ${
      isActive ? 'text-gold' : 'text-steel hover:text-ivory'
    }`;

  const items = (
    <>
      <NavLink to="/how-it-works" className={linkCls}>
        Cara Kerjanya
      </NavLink>
      <NavLink to="/our-story" className={linkCls}>
        Cerita Kami
      </NavLink>
      {user ? (
        <NavLink to="/dashboard" className={linkCls}>
          Ruangmu
        </NavLink>
      ) : (
        <NavLink to="/signin" className={linkCls}>
          Masuk
        </NavLink>
      )}
    </>
  );

  return (
    <header className="fixed top-0 inset-x-0 z-40 bg-ink/80 backdrop-blur-md border-b border-ink-border/60">
      <div className="container-page flex items-center justify-between py-4">
        <Wordmark small />
        <nav className="hidden md:flex items-center gap-8">{items}</nav>
        <div className="hidden md:block">
          <Link to="/create" className="btn-gold !px-5 !py-2.5">
            Buat Kapsul Waktu
          </Link>
        </div>
        <button
          className="md:hidden text-ivory p-2"
          onClick={() => setOpen((o) => !o)}
          aria-label="Buka menu"
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      {open && (
        <div className="md:hidden border-t border-ink-border/60 bg-ink/95 backdrop-blur-md animate-fade-in">
          <div className="container-page py-5 flex flex-col gap-5">
            {items}
            <Link to="/create" className="btn-gold" onClick={() => setOpen(false)}>
              Buat Kapsul Waktu
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="relative border-t border-ink-border/60 mt-24">
      <div className="container-page py-12 flex flex-col md:flex-row gap-8 md:items-center md:justify-between">
        <div>
          <Wordmark />
          <p className="mt-4 text-sm text-steel max-w-xs leading-relaxed italic font-serif text-base">
            “Suai di masa depan, masa lalumu menunggumu.”
          </p>
        </div>
        <div className="flex flex-col gap-3 text-sm text-steel">
          <Link to="/how-it-works" className="hover:text-gold transition-colors">Cara Kerjanya</Link>
          <Link to="/our-story" className="hover:text-gold transition-colors">Cerita Kami</Link>
          <Link to="/dashboard" className="hover:text-gold transition-colors">Ruangmu</Link>
          <Link to="/join" className="hover:text-gold transition-colors inline-flex items-center gap-2">
            <Inbox size={14} /> Aku Punya Undangan
          </Link>
        </div>
      </div>
      <div className="border-t border-ink-border/40">
        <div className="container-page py-5 flex items-center justify-between text-[11px] uppercase tracking-[0.18em] text-steel-dim">
          <span>© {new Date().getFullYear()} Lima Tahun Dari Sekarang</span>
          <span className="hidden sm:inline-flex items-center gap-2">
            <Mail size={12} /> Tulis hari ini. Temui dirimu lima tahun lagi.
          </span>
        </div>
      </div>
    </footer>
  );
}
