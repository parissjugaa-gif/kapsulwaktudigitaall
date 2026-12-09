import { Link } from 'react-router-dom';
import { ArrowRight, Feather, Lock, Hourglass, Inbox } from 'lucide-react';
import { SiteNav, SiteFooter } from '@/components/Layout';
import { StarsBackground } from '@/components/Atmosphere';

function EnvelopeArt() {
  return (
    <div className="relative mx-auto w-full max-w-md animate-rise-in" style={{ animationDelay: '0.4s' }}>
      <div className="absolute -inset-10 rounded-full bg-gold/[0.05] blur-3xl" />
      <div
        className="absolute -inset-4 rounded-lg bg-[radial-gradient(circle_at_30%_20%,rgba(197,164,109,0.12),transparent_60%)]"
        aria-hidden
      />
      <div className="relative aspect-[4/3] w-full">
        <svg viewBox="0 0 400 300" className="h-full w-full drop-shadow-[0_40px_60px_rgba(0,0,0,0.6)]">
          <defs>
            <linearGradient id="envBody" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1B2740" />
              <stop offset="100%" stopColor="#131D31" />
            </linearGradient>
            <linearGradient id="envFlap" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#243352" />
              <stop offset="100%" stopColor="#182338" />
            </linearGradient>
            <linearGradient id="goldEdge" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E2CF9F" />
              <stop offset="100%" stopColor="#8D7651" />
            </linearGradient>
          </defs>
          <rect x="40" y="90" width="320" height="180" rx="6" fill="url(#envBody)" stroke="#2A3A5A" strokeWidth="1.5" />
          <path d="M40 96 L200 210 L360 96" fill="none" stroke="#2A3A5A" strokeWidth="1.5" />
          <path d="M40 270 L165 175 M360 270 L235 175" fill="none" stroke="#223050" strokeWidth="1.2" />
          <path d="M40 90 L200 205 L360 90 L360 96 L200 213 L40 96 Z" fill="url(#envFlap)" stroke="#2E405F" strokeWidth="1.5" />
          <circle cx="200" cy="205" r="26" fill="#0C1322" stroke="url(#goldEdge)" strokeWidth="2" />
          <circle cx="200" cy="205" r="17" fill="none" stroke="url(#goldEdge)" strokeWidth="1" opacity="0.7" />
          <text x="200" y="212" textAnchor="middle" fill="#C5A46D" fontSize="16" fontFamily="Georgia, serif" letterSpacing="2">
            V
          </text>
        </svg>
      </div>
      <p className="mt-2 text-center text-[11px] uppercase tracking-widest2 text-steel-dim">
        Tertutup rapat, menanti hari yang ditetapkan
      </p>
    </div>
  );
}

export default function Landing() {
  return (
    <div className="grain min-h-screen bg-ink">
      <StarsBackground />
      <SiteNav />

      <main className="relative">
        {/* HERO */}
        <section className="relative pt-36 pb-24 md:pt-44 md:pb-32">
          <div className="container-page grid items-center gap-16 md:grid-cols-2">
            <div className="animate-rise-in">
              <p className="eyebrow mb-6">Sebuah kapsul waktu digital</p>
              <h1 className="heading-xl text-balance">
                LIMA TAHUN
                <br />
                <span className="text-gold-soft">DARI SEKARANG.</span>
              </h1>
              <p className="mt-7 max-w-md font-serif text-xl italic text-ivory/80 leading-relaxed">
                “Suatu hari di masa depan, masa lalumu menunggumu.”
              </p>
              <p className="mt-5 max-w-md text-[15px] text-steel leading-[1.7]">
                Tulislah surat untuk orang yang belum kau jadi — dirimu lima tahun dari sekarang.
                Titipkan mimpimu, harapanmu, dan secikil apa pun dari dirimu hari ini. Lalu,
                ketika waktunya tiba, kembalilah dan temui dia.
              </p>
              <div className="mt-10 flex flex-col sm:flex-row gap-4">
                <Link to="/create" className="btn-gold">
                  Mulai Kapsul Waktumu <ArrowRight size={15} />
                </Link>
                <Link to="/join" className="btn-ghost">
                  <Inbox size={15} /> Aku Punya Undangan
                </Link>
              </div>
            </div>
            <EnvelopeArt />
          </div>
        </section>

        {/* THE IDEA */}
        <section className="relative py-24 border-t border-ink-border/50">
          <div className="container-page max-w-3xl text-center">
            <p className="eyebrow mb-6">Gagasan Dasar</p>
            <h2 className="heading-lg text-balance">Waktu terus berjalan. Kenangan tetap tinggal.</h2>
            <div className="mt-8 space-y-6 text-[16px] text-steel leading-[1.8]">
              <p>
                Ada kata-kata yang kau pikul hari ini — dan pantas untuk melangkah jauh. Kata-kata
                tentang siapa dirimu sekarang: kamar yang kau sewa, malam-malam panjang yang kau
                lewati, kemenangan kecil yang tak pernah kau bercerita, dan keraguan yang jarang
                kau ucapkan keras-keras.
              </p>
              <p>
                Sebuah kapsul waktu memungkinkan kau mengumpulkan kata-kata itu dan mengirimnya
                ke depan. Bukan kepada dunia. Hanya kepada satu orang: dirimu lima tahun dari
                sekarang.
              </p>
              <p className="text-ivory/85 font-serif text-lg italic">
                Tulis hari ini. Temui dirimu lima tahun dari sekarang.
              </p>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section id="how-it-works" className="relative py-24 border-t border-ink-border/50">
          <div className="container-page">
            <div className="text-center">
              <p className="eyebrow mb-6">Cara Kerjanya</p>
              <h2 className="heading-lg">Tiga ritual sunyi.</h2>
            </div>
            <div className="mt-16 grid gap-6 md:grid-cols-3">
              {[
                {
                  n: '01',
                  title: 'TULIS',
                  icon: Feather,
                  body: 'Tuliskan surat untuk dirimu di masa depan. Siapa dirimu hari ini? Apa yang kau impikan? Apa yang kau harap tak pernah kau lupakan?',
                },
                {
                  n: '02',
                  title: 'SEGEL',
                  icon: Lock,
                  body: 'Segelkan kata-katamu dengan satu tanggal pembukaan yang sama untuk semua. Suratmu tetap milikmu seorang — bahkan dari mereka yang berbagi kapsul denganmu.',
                },
                {
                  n: '03',
                  title: 'KEMBALI',
                  icon: Hourglass,
                  body: 'Ketika harinya tiba, temui kembali dirimu yang lalu. Baca kata-katamu sendiri, ingat, dan rasakan betapa jauhnya kau telah melangkah.',
                },
              ].map((s, i) => (
                <div
                  key={s.n}
                  className="card-surface group relative overflow-hidden p-8 transition-all duration-500 hover:border-gold/40 animate-rise-in"
                  style={{ animationDelay: `${i * 0.15}s` }}
                >
                  <div className="absolute -right-4 -top-6 font-serif text-[96px] text-ink-3/90 select-none transition-colors duration-500 group-hover:text-gold-faint">
                    {s.n}
                  </div>
                  <s.icon size={22} className="text-gold" />
                  <h3 className="mt-6 font-serif text-2xl tracking-[0.12em] text-ivory">{s.title}</h3>
                  <p className="mt-4 text-[14px] text-steel leading-[1.75]">{s.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CLOSING */}
        <section className="relative py-28 border-t border-ink-border/50 overflow-hidden">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 70% 90% at 50% 110%, rgba(197,164,109,0.1), transparent 65%)',
            }}
          />
          <div className="container-page relative text-center max-w-3xl">
            <h2 className="heading-lg text-balance text-ivory">
              Suatu hari nanti, kau akan membaca kata-kata yang kau tulis hari ini.
            </h2>
            <p className="mx-auto mt-6 max-w-lg text-steel leading-relaxed">
              Mulailah kapsul untuk dirimu sendiri, atau kumpulkan orang-orang yang berarti dan
              bukalah bersama-sama.
            </p>
            <Link to="/create" className="btn-gold mt-10">
              Mulai Perjalananmu <ArrowRight size={15} />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
