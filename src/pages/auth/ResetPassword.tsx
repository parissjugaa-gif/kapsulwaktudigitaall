import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { AuthShell, AuthError, SubmitButton, Field } from './AuthShell';

export default function ResetPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit() {
    setError(null);
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/update-password`,
    });
    setBusy(false);
    if (error) {
      setError(error.message);
      return;
    }
    setSent(true);
  }

  return (
    <AuthShell
      title="Pulihkan akunmu."
      subtitle="Masukkan emailmu dan kami akan mengirim tautan untuk membuat kata sandi baru."
      footer={
        <Link to="/signin" className="text-gold hover:text-gold-soft transition-colors">
          Kembali ke Halaman Masuk
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-6 text-center">
          <p className="text-steel text-sm leading-relaxed">
            Jika ada akun untuk email itu, tautan pemulihan sedang meluncur ke arahmu. Cek kotak
            masukmu, ya.
          </p>
          <Link to="/signin" className="btn-ghost w-full">
            Kembali ke Halaman Masuk
          </Link>
        </div>
      ) : (
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
        >
          <AuthError message={error} />
          <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" placeholder="nama@contoh.com" />
          <SubmitButton busy={busy} label="Kirim Tautan Pemulihan" />
        </form>
      )}
    </AuthShell>
  );
}
