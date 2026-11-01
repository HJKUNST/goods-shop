import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import Footer from '@/components/Footer';
import Header from '@/components/Header';
import { won } from '@/lib/catalog';
import { effectiveStatus, type OrderStatus } from '@/lib/order';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { currentUserId } from '@/lib/supabase-auth';
import { signOut } from '@/app/login/actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '내 주문' };

const LABEL: Record<OrderStatus, string> = {
  pending: '입금 대기', paid: '입금 확인', needs_review: '입금 확인 중', expired: '기한 지남', cancelled: '취소', refunded: '환불',
};

export default async function MyOrders() {
  const userId = await currentUserId();
  if (!userId) redirect('/login?next=/my/orders');

  // 서명을 검증한 사용자 id로만 거름
  const { data, error } = await supabaseAdmin
    .from('orders')
    .select('order_no, view_token, status, amount_due, expires_at, created_at, order_lines(label, qty)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;

  return (
    <>
      <Header />
      <main className="mx-auto max-w-xl px-4 pt-6 pb-12">
        <div className="flex items-baseline justify-between">
          <h1 className="text-[28px] leading-tight font-semibold">내 주문</h1>
          <form action={signOut}><button className="text-sm underline underline-offset-4">로그아웃</button></form>
        </div>
        {data.length === 0 && (
          <div className="mt-8">
            <p className="text-base">로그인한 뒤 주문한 내역이 없어요.</p>
            <p className="mt-1 text-sm text-stone-600">로그인 없이 주문했다면 <Link href="/orders/lookup" className="underline underline-offset-4">주문 조회</Link>에서 찾을 수 있어요.</p>
          </div>
        )}
        <ul className="mt-6 space-y-6">
          {data.map((o) => (
            <li key={o.order_no}>
              <Link href={`/orders/${o.order_no}?t=${o.view_token}`} className="block hover:underline hover:underline-offset-4">
                <span className="block text-base font-medium">{LABEL[effectiveStatus(o.status as OrderStatus, o.expires_at)]}</span>
                <span className="tnum block text-sm">{o.order_no}, {won(o.amount_due)}</span>
                <span className="block text-sm text-stone-600">{o.order_lines.map((l) => `${l.label} ${l.qty}개`).join(', ')}</span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <Footer />
    </>
  );
}
