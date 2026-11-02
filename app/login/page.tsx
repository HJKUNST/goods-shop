import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import Footer from '@/components/Footer';
import Header from '@/components/Header';
import { currentUserId, isAuthConfigured } from '@/lib/supabase-auth';
import { signInWithKakao } from './actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '로그인' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  if (await currentUserId()) redirect('/my/orders');
  const on = isAuthConfigured();

  return (
    <>
      <Header />
      <main className="mx-auto max-w-md px-4 pt-6 pb-12">
        <h1 className="text-[28px] leading-tight font-semibold">로그인</h1>
        <p className="mt-2 mb-8 text-base text-stone-600">로그인하면 내 주문을 모아 볼 수 있어요. 로그인하지 않아도 주문할 수 있어요.</p>
        {error && <p role="alert" className="mb-4 text-sm">로그인하지 못했어요. 다시 시도해 주세요.</p>}
        {on ? (
          <form action={signInWithKakao}>
            <input type="hidden" name="next" value={next ?? ''} />
            <button className="h-13 w-full bg-[#FEE500] text-base font-medium text-stone-900">카카오로 계속하기</button>
          </form>
        ) : (
          <p className="bg-stone-100 p-4 text-sm">로그인은 공동구매가 시작되면 열려요.</p>
        )}
        <p className="mt-6 text-sm"><Link href="/orders/lookup" className="underline underline-offset-4">로그인 없이 주문 조회</Link></p>
      </main>
      <Footer />
    </>
  );
}
