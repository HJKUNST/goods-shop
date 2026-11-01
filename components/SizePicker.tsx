'use client';

import { SIZES } from '@/lib/catalog';

export default function SizePicker({ label, value, onChange }: { label: string; value: string | undefined; onChange: (size: string) => void }) {
  return (
    <div role="radiogroup" aria-label={`${label} 사이즈`} className="-ml-2 flex gap-1">
      {SIZES.map((s) => (
        <button
          key={s}
          type="button"
          role="radio"
          aria-checked={value === s}
          onClick={() => onChange(s)}
          className={`min-h-11 min-w-11 px-2 text-base ${value === s ? 'font-semibold underline underline-offset-4' : ''}`}
        >
          {s}
        </button>
      ))}
    </div>
  );
}
