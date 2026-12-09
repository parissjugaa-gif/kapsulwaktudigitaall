import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { SiteNav, SiteFooter } from '@/components/Layout';
import { StarsBackground } from '@/components/Atmosphere';

export default function OurStory() {
  return (
    <div className="grain min-h-screen bg-ink">
      <StarsBackground />
      <SiteNav />
      <main className="relative pt-36 pb-8">
        <div className="container-page max-w-3xl">
          <p className="eyebrow mb-6">Cerita Kami</p>
          <h1 className="heading-lg text-balance">
            Waktu terus berjalan. Kenangan tetap tinggal.
          </h1>

          <div className="mt-10 space-y-7 text-[16px] text-steel leading-[1.85]">
            <p>
              Lima Tahun Dari Sekarang berawal dari sebuah perasaan sederhana yang akrab bagi kita
              semua: keyakinan bahwa siapa dirimu hari ini — di musim hidup yang biasa-biasa ini —
              adalah sesuatu yang layak dijaga. Bukan untuk diperlihatkan kepada dunia. Tetapi
              untuk dirimu sendiri, kelak.
            </p>
            <p>
              Foto-foto tenggelam dalam gulir tanpa akhir. Pesan-pesan menumpuk lalu terkubur oleh
              pesan-pesan baru. Tetapi sebuah surat — yang disegel, diberi tanggal, menunggu lima
              tahun penuh untuk satu pembaca — membawa beban yang berbeda. Ia meminta dua hal yang
              jarang kita punya: kesabaran, dan sedikit kepercayaan kepada siapa dirimu kelak.
            </p>
            <p>
              Maka kami membangun sebuah tempat yang sunyi untuknya. Sebuah kapsul yang bisa kau
              bagi bersama orang-orang yang berarti — sekelompok sahabat, sebuah keluarga,
              sebuah lingkaran pertemanan — dengan satu hitung mundur yang sama, yang ditatap
              bersama oleh semua orang. Dan di dalam ritual bersama itu, ada ruang privat untuk
              setiap orang: sebuah surat yang tak bisa dibuka oleh siapa pun. Bukan oleh
              kelompokmu. Bukan oleh pendiri kapsul. Bukan juga oleh kami.
            </p>
            <p>
              Ketika harinya tiba, tembok itu mengingat siapa saja yang pernah berdiri di sana.
              Dan kau akan bertemu dengan dirimu yang lalu — dengan jarak lima tahun di antara
              kalian, dan tanpa rasa malu yang mungkin kau duga.
            </p>
            <p className="font-serif text-xl italic text-ivory/85">
              “Hari ini adalah kenangan yang menanti untuk terjadi. Tuliskan. Segelkan. Dan temui
              dirimu lima tahun dari sekarang.”
            </p>
          </div>

          <div className="mt-14 flex flex-col sm:flex-row gap-4">
            <Link to="/create" className="btn-gold">
              Mulai Kapsul Waktumu <ArrowRight size={15} />
            </Link>
            <Link to="/how-it-works" className="btn-ghost">
              Lihat Cara Kerjanya
            </Link>
          </div>
        </div>
        <div className="py-20" />
      </main>
      <SiteFooter />
    </div>
  );
}
