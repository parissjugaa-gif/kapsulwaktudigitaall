import { Link } from 'react-router-dom';
import { ArrowRight, Feather, Lock, Hourglass } from 'lucide-react';
import { SiteNav, SiteFooter } from '@/components/Layout';
import { StarsBackground } from '@/components/Atmosphere';

export default function HowItWorks() {
  const steps = [
    {
      n: '01',
      title: 'TULIS',
      icon: Feather,
      body: 'Kau menulis surat untuk dirimu di masa depan, dengan kata-katamu sendiri. Ada pertanyaan pelengkap untuk membantu jika halaman terasa kosong — tetapi kau bebas menulis apa pun, atau menyisipkan sebuah foto yang layak dijaga. Bisa juga sebuah rekaman suara: tawa, jeda, atau nada bicara dari dirimu hari ini.',
    },
    {
      n: '02',
      title: 'SEGEL',
      icon: Lock,
      body: 'Suratmu disegel untuk hari pembukaan yang dipilih bersama oleh kelompokmu. Surat yang telah disegel tidak dapat disunting, dibaca, atau diintip — oleh siapa pun, termasuk orang yang mendirikan kapsul ini.',
    },
    {
      n: '03',
      title: 'KEMBALI',
      icon: Hourglass,
      body: 'Saat hitung mundur bersama mencapai nol, Tembok Kenangan itu terbangun perlahan. Kau membaca suratmu sendiri, melihat siapa saja yang telah menempuh perjalanan ini, dan menulis sebuah renungan untuk dikirim kembali ke dirimu yang lalu.',
    },
  ];

  return (
    <div className="grain min-h-screen bg-ink">
      <StarsBackground />
      <SiteNav />
      <main className="relative pt-36 pb-8">
        <div className="container-page max-w-3xl">
          <p className="eyebrow mb-6">Cara Kerjanya</p>
          <h1 className="heading-lg text-balance">Sebuah ritual dalam tiga babak.</h1>
          <p className="mt-6 text-steel leading-[1.8] max-w-xl">
            Lima Tahun Dari Sekarang dibangun di sekitar satu momen bersama: hari ketika kapsulmu
            terbuka. Segala sesuatu sebelum itu adalah persiapan. Segala sesuatu setelahnya adalah
            perjumpaan.
          </p>
        </div>

        <div className="container-page mt-16 space-y-6 max-w-4xl">
          {steps.map((s, i) => (
            <div
              key={s.n}
              className="card-surface p-8 md:p-10 flex gap-8 animate-rise-in"
              style={{ animationDelay: `${i * 0.15}s` }}
            >
              <div className="hidden sm:flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-gold/30 bg-gold-faint">
                <s.icon size={22} className="text-gold" />
              </div>
              <div>
                <p className="eyebrow">Babak {s.n}</p>
                <h2 className="mt-3 font-serif text-3xl tracking-[0.12em] text-ivory">{s.title}</h2>
                <p className="mt-4 text-[15px] text-steel leading-[1.8]">{s.body}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="container-page text-center py-20">
          <Link to="/create" className="btn-gold">
            Mulai Perjalananmu <ArrowRight size={15} />
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
