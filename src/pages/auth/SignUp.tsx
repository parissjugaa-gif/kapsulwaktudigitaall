import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/components/Toast';
import { AuthShell, AuthError, SubmitButton, Field } from './AuthShell';

export default function SignUp() {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const next = params.get('next');

  async function handleSubmit() {
    setError(null);
    if (password.length < 8) {
      setError('Kata sandimu perlu setidaknya delapan karakter.');
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { display_name: displayName.trim() },
        emailRedirectTo: `${window.location.origin}/dashboard`,
      },
    });
    if (error) {
      setError(
        error.message.includes('already registered')
          ? 'Akun dengan email ini sudah ada. Coba masuk saja, ya.'
          : error.message
      );
      setBusy(false);
      return;
    }
    if (data.session) {
      toast('success', 'Akunmu sudah siap. Selamat datang.');
      navigate(next || '/dashboard', { replace: true });
    } else {
      setDone(true);
      setBusy(false);
    }
  }

  if (done) {
    return (
      <AuthShell
        title="Cek kotak masukmu, ya."
        subtitle="Kami mengirim tautan konfirmasi ke emailmu. Klik tautan itu untuk mengaktifkan akun, lalu masuk kembali."
      >
        <Link to="/signin" className="btn-gold w-full">
          Kembali ke Halaman Masuk
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Mulai kisahmu."
      subtitle="Buat akunmu sekarang. Dirimu lima tahun lagi akan berterima kasih untuk ini."
      footer={
        <>
          Sudah punya akun?{' '}
          <Link to="/signin" className="text-gold hover:text-gold-soft transition-colors">
            Masuk
          </Link>
        </>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
      >
        <AuthError message={error} />
        <Field
          label="Nama panggilan"
          value={displayName}
          onChange={setDisplayName}
          placeholder="Seperti apa kami harus menyapamu?"
          minLength={2}
        />
        <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" placeholder="nama@contoh.com" />
        <Field
          label="Kata sandi"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          placeholder="Minimal delapan karakter"
          minLength={8}
        />
        <SubmitButton busy={busy} label="Buat Akun" />
      </form>
    </AuthShell>
  );
}
