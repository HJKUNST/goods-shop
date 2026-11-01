'use client';

import { useState } from 'react';
import { SIZES } from '@/lib/catalog';

export default function SizePicker({ label }: { label: string }) {
  const [size, setSize] = useState<string | null>(null);
  return (
    <div role="radiogroup" aria-label={`${label} 사이즈`} className="-ml-2 flex gap-1">
      {SIZES.map((s) => (
        <button
          key={s}
          type="button"
          role="radio"
          aria-checked={size === s}
          onClick={() => setSize(s)}
          className={`min-h-11 min-w-11 px-2 text-base ${size === s ? 'font-semibold underline underline-offset-4' : ''}`}
        >
          {s}
        </button>
      ))}
    </div>
  );
}
