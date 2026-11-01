import type { Metadata } from 'next';
import Footer from '@/components/Footer';
import Header from '@/components/Header';
import LookupForm from './LookupForm';

export const metadata: Metadata = { title: '주문 조회' };

export default function LookupPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-md px-4 pt-6 pb-12">
        <h1 className="text-[28px] leading-tight font-semibold">주문 조회</h1>
        <p className="mt-2 mb-8 text-base text-stone-600">접수 메일에 적힌 주문번호로 입금 안내를 다시 볼 수 있어요.</p>
        <LookupForm />
      </main>
      <Footer />
    </>
  );
}
