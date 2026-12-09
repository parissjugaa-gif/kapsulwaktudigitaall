export const PHOTO_FILTERS = [
  { id: 'none', label: 'Original', css: undefined },
  { id: 'sepia', label: 'Sepia', css: 'sepia(0.75) contrast(1.05) brightness(1.02)' },
  { id: 'warm', label: 'Golden Hour', css: 'sepia(0.35) saturate(1.3) hue-rotate(-12deg) brightness(1.06)' },
  { id: 'vintage', label: 'Vintage', css: 'sepia(0.45) contrast(0.92) saturate(0.85) brightness(1.04)' },
  { id: 'mono', label: 'Silver', css: 'grayscale(1) contrast(1.08)' },
  { id: 'noir', label: 'Noir', css: 'grayscale(1) contrast(1.35) brightness(0.92)' },
] as const;

export type PhotoFilterId = (typeof PHOTO_FILTERS)[number]['id'];

export function PhotoFilterPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {PHOTO_FILTERS.map((f) => (
        <button
          key={f.id}
          onClick={() => onChange(f.id)}
          className={`rounded-full border px-3 py-1.5 text-[11px] tracking-wide transition-all duration-300 ${
            value === f.id
              ? 'border-gold bg-gold-faint text-gold'
              : 'border-ink-border text-steel hover:border-gold/40 hover:text-ivory'
          }`}
        >
          {f.label}
        </button>
      ))}
    </div>
  );
}
