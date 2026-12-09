import { FormEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { StarsBackground } from '@/components/Atmosphere';
import { Wordmark } from '@/components/Layout';

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grain relative min-h-screen bg-ink flex flex-col">
      <StarsBackground />
      <div className="relative z-10 flex justify-center pt-10">
        <Wordmark />
      </div>
      <div className="relative z-10 flex flex-1 items-center justify-center px-4 py-14">
        <div className="w-full max-w-md card-surface p-8 md:p-10 animate-rise-in">
          <h1 className="font-serif text-3xl text-ivory">{title}</h1>
          <p className="mt-2 text-sm text-steel leading-relaxed">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-steel">{footer}</div>}
        </div>
      </div>
      <div className="relative z-10 pb-8 text-center text-[11px] uppercase tracking-widest2 text-steel-dim">
        <Link to="/" className="hover:text-gold transition-colors">
          Five Years From Now
        </Link>
      </div>
    </div>
  );
}

export function AuthError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="rounded-sm border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-ivory/90">
      {message}
    </div>
  );
}

export function SubmitButton({ busy, label }: { busy: boolean; label: string }) {
  return (
    <button type="submit" className="btn-gold w-full" disabled={busy}>
      {busy ? 'Sebentar, ya…' : label}
    </button>
  );
}

export function Field({
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  autoComplete,
  required = true,
  minLength,
  maxLength,
  hint,
}: {
  label: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="field-label">{label}</span>
      <input
        className="field-input"
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={required}
        minLength={minLength}
        maxLength={maxLength}
      />
      {hint && <span className="mt-1.5 block text-[12px] text-steel-dim">{hint}</span>}
    </label>
  );
}

export function useAuthForm() {
  return (e: FormEvent, fn: () => Promise<void>) => {
    e.preventDefault();
    return fn();
  };
}
