import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/components/Toast';
import { AuthShell, AuthError, SubmitButton, Field } from './AuthShell';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const next = params.get('next');

  async function handleSubmit() {
    setError(null);
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      setError(
        error.message === 'Invalid login credentials'
          ? 'Kombinasi email dan kata sandi itu tidak cocok dengan catatan kami.'
          : error.message
      );
      setBusy(false);
      return;
    }
    toast('success', 'Selamat datang kembali.');
    navigate(next || '/dashboard', { replace: true });
  }

  return (
    <AuthShell
      title="Selamat datang kembali."
      subtitle="Masuklah untuk menjenguk kapsul-kapsulmu — atau sekadar untuk melanjutkan surat yang belum selesai."
      footer={
        <>
          Baru di sini?{' '}
          <Link to="/signup" className="text-gold hover:text-gold-soft transition-colors">
            Buat akun
          </Link>
          <span className="mx-2 text-ink-border">·</span>
          <Link to="/reset-password" className="text-steel hover:text-ivory transition-colors">
            Lupa kata sandi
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
        <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" placeholder="nama@contoh.com" />
        <Field label="Kata sandi" type="password" value={password} onChange={setPassword} autoComplete="current-password" placeholder="Kata sandimu" />
        <SubmitButton busy={busy} label="Masuk" />
      </form>
    </AuthShell>
  );
}
