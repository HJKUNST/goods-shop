import Link from 'next/link';
import Footer from '@/components/Footer';
import Header from '@/components/Header';

export default function Home() {
  return (
    <>
      <main className="on-dark relative flex h-dvh flex-col justify-end overflow-hidden bg-stone-900 text-white">
        <Header overlay tone="light" />
        <picture>
          <source media="(min-width: 1024px)" srcSet="/img/hero-wide.webp" />
          <img src="/img/hero-tall.webp" alt="바람막이 등판 인쇄 시안. 회화나무와 Every new world begins with one mind at study. 문장" className="absolute inset-0 size-full object-cover" />
        </picture>
        <div className="relative space-y-3 p-4 lg:p-6">
          <h1 className="text-[28px] leading-tight font-semibold">2026 FALL</h1>
          <p className="text-base">Lectured in Anguk. Worn everywhere.</p>
          <div className="flex items-center gap-5 pt-1">
            <Link href="/shop" className="flex h-13 w-48 items-center justify-center bg-lime text-base font-medium text-stone-900 lg:w-60">SHOP</Link>
            <Link href="/about" className="text-base underline underline-offset-4">ABOUT</Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
