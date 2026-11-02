import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import Footer from '@/components/Footer';
import Header from '@/components/Header';
import { getShopConfig, isSaleClosed } from '@/lib/config';
import { SHIP_NOTICE } from '@/lib/schedule';
import OrderForm from './OrderForm';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '주문서' };

export default function OrderPage() {
  const demo = !process.env.SUPABASE_URL;
  const closed = !demo && isSaleClosed();
  return (
    <>
      <Header />
      <main className="px-4 pt-4 pb-12 lg:px-6">
        <h1 className="mb-6 text-[28px] leading-tight font-semibold">주문서</h1>
        {closed ? (
          <div className="space-y-2">
            <p className="text-base">주문이 마감되었어요.</p>
            <p className="text-sm text-stone-600">이미 주문하셨다면 <Link href="/orders/lookup" className="underline underline-offset-4">주문 조회</Link>에서 상태를 볼 수 있어요.</p>
          </div>
        ) : (
          <Suspense><OrderForm demo={demo} shipNotice={demo ? SHIP_NOTICE : getShopConfig().shipNotice} /></Suspense>
        )}
      </main>
      <Footer />
    </>
  );
}
