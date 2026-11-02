import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Footer from '@/components/Footer';
import Header from '@/components/Header';
import { CONTACT } from '@/lib/legal';
import type { OrderStatus } from '@/lib/order';
import { SHIP_NOTICE } from '@/lib/schedule';
import DepositGuide from '../[orderNo]/DepositGuide';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '입금 안내 예시' };

const STATES: [OrderStatus, string][] = [['pending', '입금 대기'], ['paid', '확인됨'], ['needs_review', '확인 중'], ['expired', '기한 지남']];
const NONE = '(미정)';

// 시연 단계 전용 예시. DB를 연결하면 열리지 않음
export default async function Preview({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  if (process.env.SUPABASE_URL) notFound();
  const wanted = (await searchParams).state;
  const state = STATES.find(([s]) => s === wanted)?.[0] ?? 'pending';
  const expiresAt = new Date(Date.now() + (state === 'expired' ? -3_600_000 : 86_000_000)).toISOString();
  return (
    <>
      <Header />
      <nav aria-label="예시 상태" className="flex flex-wrap items-center gap-x-4 bg-stone-100 px-4 py-2 text-sm lg:px-6">
        <span>예시 화면이에요. 실제 주문이 아니에요.</span>
        {STATES.map(([s, l]) => <Link key={s} href={`/orders/preview?state=${s}`} aria-current={s === state ? 'page' : undefined} className={`min-h-11 content-center ${s === state ? 'font-semibold underline underline-offset-4' : ''}`}>{l}</Link>)}
      </nav>
      <DepositGuide
        preview
        token=""
        config={{ bank: { name: NONE, account: NONE, holder: NONE }, shipNotice: SHIP_NOTICE, contact: CONTACT, tossBank: null }}
        order={{
          orderNo: '1107-A2B3', customerName: '(주문자)', subtotal: 75500, shippingFee: 3000, uniqueDiscount: 320, amountDue: 78180,
          status: state, expiresAt, fulfillment: 'delivery',
          items: [
            { name: 'MAJOR 전공', option: '建明苑 TEE M, ONE MIND WINDBREAKER L, 建明苑 STICKER (예시)', qty: 1, lineTotal: 73000 },
            { name: '建明苑 STICKER', option: '', qty: 1, lineTotal: 2500 },
          ],
        }}
      />
      <Footer />
    </>
  );
}
