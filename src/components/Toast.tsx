import {
  createContext,
  useCallback,
  useContext,
  useState,
  ReactNode,
} from 'react';
import { CheckCircle, AlertCircle, Info, X } from 'lucide-react';

type Toast = { id: number; kind: 'success' | 'error' | 'info'; message: string };

const ToastContext = createContext<{ toast: (kind: Toast['kind'], message: string) => void } | null>(
  null
);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((kind: Toast['kind'], message: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5200);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-6 right-4 left-4 sm:left-auto z-[60] flex flex-col gap-2 sm:w-96">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="animate-rise-in flex items-start gap-3 rounded-md border bg-ink-3/95 px-4 py-3.5 text-sm shadow-2xl backdrop-blur"
            style={{
              borderColor:
                t.kind === 'success'
                  ? 'rgba(111,169,124,0.4)'
                  : t.kind === 'error'
                    ? 'rgba(196,103,94,0.5)'
                    : 'rgba(197,164,109,0.4)',
            }}
          >
            {t.kind === 'success' && <CheckCircle size={17} className="mt-0.5 shrink-0 text-success" />}
            {t.kind === 'error' && <AlertCircle size={17} className="mt-0.5 shrink-0 text-danger" />}
            {t.kind === 'info' && <Info size={17} className="mt-0.5 shrink-0 text-gold" />}
            <span className="text-ivory/90 leading-relaxed">{t.message}</span>
            <button
              onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))}
              className="ml-auto text-steel hover:text-ivory transition-colors"
              aria-label="Tutup"
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx.toast;
}
