import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/components/Toast';
import { AuthShell, AuthError, SubmitButton, Field } from './AuthShell';

export default function UpdatePassword() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  async function handleSubmit() {
    setError(null);
    if (password.length < 8) {
      setError('Kata sandimu perlu setidaknya delapan karakter.');
      return;
    }
    if (password !== confirm) {
      setError('Kedua kata sandi itu tidak sama.');
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setError(error.message);
      return;
    }
    toast('success', 'Kata sandi barumu sudah terpasang.');
    navigate('/dashboard', { replace: true });
  }

  return (
    <AuthShell
      title="Pilih kata sandi baru."
      subtitle="Pilihlah yang mudah kau ingat — lima tahun lagi kau akan membutuhkannya lagi."
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
      >
        <AuthError message={error} />
        <Field label="Kata sandi baru" type="password" value={password} onChange={setPassword} autoComplete="new-password" minLength={8} />
        <Field label="Ulangi kata sandi baru" type="password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
        <SubmitButton busy={busy} label="Simpan Kata Sandi" />
      </form>
    </AuthShell>
  );
}
