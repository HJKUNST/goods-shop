'use client';

import Link from 'next/link';
import { useState } from 'react';
import { discount, product, won, type Bundle } from '@/lib/catalog';
import Locked from './Locked';
import SizePicker from './SizePicker';

export default function BundleDetail({ bundle }: { bundle: Bundle }) {
  const [index, setIndex] = useState(0);
  const option = bundle.options[index];
  const slots = option.slots.map((s) => product(s)!);

  return (
    <>
      <div className="grid gap-6 px-4 pt-4 pb-8 lg:grid-cols-[1fr_348px] lg:gap-12 lg:px-6 lg:pb-12">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold">{bundle.name}</h1>
          <p className="text-base">{bundle.nameKo}</p>
          <p className="tnum mt-3 text-xl font-medium">{won(option.price)}</p>
          <p className="tnum text-base">낱개 합계 {won(option.total)}에서 {discount(option)} 할인</p>
          <p className="mt-1 text-sm text-stone-600">{bundle.note}</p>
          {bundle.options.length > 1 && (
            <div role="radiogroup" aria-label="아우터 선택" className="mt-5">
              <p className="text-sm font-semibold">아우터</p>
              {bundle.options.map((o, i) => (
                <button key={o.label} type="button" role="radio" aria-checked={i === index} onClick={() => setIndex(i)}
                  className={`block min-h-11 text-left text-sm ${i === index ? 'font-semibold underline underline-offset-4' : ''}`}>
                  {o.label} {won(o.price)}
                </button>
              ))}
            </div>
          )}
        </div>
        <Locked />
      </div>

      <ul className="grid gap-5 px-4 lg:grid-cols-[repeat(var(--count),minmax(0,1fr))] lg:gap-0.5 lg:px-0" style={{ '--count': slots.length } as React.CSSProperties}>
        {slots.map((p) => (
          <li key={p.slug} className="flex gap-3 lg:block">
            <Link href={`/products/${p.slug}`} className="block w-24 shrink-0 lg:w-full">
              <img src={p.shots[0].src} alt={p.shots[0].alt} className="aspect-[2/3] w-full object-cover" />
            </Link>
            <div className="min-w-0 lg:px-3 lg:pt-3">
              <Link href={`/products/${p.slug}`} className="block text-base font-medium hover:underline hover:underline-offset-4">{p.name}</Link>
              <p className="tnum text-sm">{won(p.price)}</p>
              {p.sized ? <SizePicker label={p.name} /> : <p className="mt-1 text-sm text-stone-600">고를 것 없음</p>}
            </div>
          </li>
        ))}
      </ul>
      <p className="px-4 pt-4 text-sm text-stone-600 lg:px-6">사이즈 구성과 치수표는 준비 중이에요. 위 사이즈는 예시예요.</p>
    </>
  );
}
