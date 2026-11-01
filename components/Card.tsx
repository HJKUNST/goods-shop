import Link from 'next/link';
import type { Tone, Veil } from '@/lib/catalog';

export default function Card({ href, src, alt, tone, name, meta, veil }: {
  href: string; src: string; alt: string; tone: Tone; name: string; meta: string; veil: Veil;
}) {
  const text = tone === 'light' ? 'text-white on-dark' : 'text-stone-900';
  return (
    <Link href={href} className={`group relative block aspect-[2/3] overflow-hidden bg-stone-100 ${text}`}>
      <img src={src} alt={alt} loading="lazy" className="absolute inset-0 size-full object-cover" />
      <span className="absolute top-3 right-3 text-sm">시안</span>
      <span className="absolute inset-x-3 bottom-3 text-sm">
        <span className="block font-medium group-hover:underline group-hover:underline-offset-4">{name}</span>
        <span className="tnum block">{meta}</span>
      </span>
      <span aria-hidden="true" className="veil" style={{ background: veil.color, '--veil': `veil-${veil.dir}` } as React.CSSProperties} />
    </Link>
  );
}
