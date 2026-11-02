import Link from 'next/link';
import { NOTICE } from '@/lib/catalog';
import { HOST_INFO } from '@/lib/legal';

export default function Footer() {
  return (
    <footer className="space-y-2 px-4 pt-6 pb-8 text-sm text-stone-600 lg:px-6">
      <p>{NOTICE}</p>
      <nav aria-label="법적 안내" className="flex flex-wrap gap-x-4 gap-y-1">
        <Link href="/legal/terms" className="underline underline-offset-4">이용약관</Link>
        <Link href="/legal/refund" className="underline underline-offset-4">환불 정책</Link>
        <Link href="/legal/privacy" className="underline underline-offset-4">개인정보처리방침</Link>
      </nav>
      <p>{HOST_INFO.map(([k, v]) => `${k} ${v}`).join(', ')}</p>
    </footer>
  );
}
