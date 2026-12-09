import { useEffect, ReactNode } from 'react';
import { X } from 'lucide-react';

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink/85 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div
        className={`relative w-full ${wide ? 'max-w-2xl' : 'max-w-md'} card-surface animate-rise-in shadow-2xl`}
      >
        <div className="flex items-center justify-between border-b border-ink-border px-6 py-4">
          <h3 className="font-serif text-xl text-ivory">{title}</h3>
          <button onClick={onClose} className="text-steel hover:text-ivory transition-colors p-1" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  body,
  confirmLabel,
  danger,
  busy,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  body: string;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-steel text-[15px] leading-relaxed">{body}</p>
      <div className="mt-6 flex gap-3 justify-end">
        <button className="btn-quiet" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button
          className={danger ? 'btn-gold !bg-danger !text-ink' : 'btn-gold'}
          onClick={onConfirm}
          disabled={busy}
        >
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-24">
      <div className="h-8 w-8 rounded-full border-2 border-gold/25 border-t-gold animate-spin" />
      {label && <p className="text-sm text-steel tracking-wide">{label}</p>}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  actionLabel,
  onAction,
  to,
}: {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  to?: string;
}) {
  return (
    <div className="card-surface px-8 py-16 text-center animate-fade-in">
      <div className="mx-auto mb-6 h-16 w-16 rounded-full border border-gold/30 flex items-center justify-center">
        <div className="h-8 w-8 rounded-full bg-gold-faint animate-seal-pulse" />
      </div>
      <h3 className="font-serif text-2xl text-ivory">{title}</h3>
      <p className="mx-auto mt-3 max-w-md text-steel leading-relaxed">{body}</p>
      {actionLabel && to && (
        <a href={to} className="btn-gold mt-8">
          {actionLabel}
        </a>
      )}
      {actionLabel && !to && onAction && (
        <button onClick={onAction} className="btn-gold mt-8">
          {actionLabel}
        </button>
      )}
    </div>
  );
}
