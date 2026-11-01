import type { Metadata } from 'next';
import Link from 'next/link';
import Footer from '@/components/Footer';
import Header from '@/components/Header';

export const metadata: Metadata = { title: 'ABOUT' };

const Shot = ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} loading="lazy" className="aspect-[2/3] w-full object-cover" />;

export default function About() {
  return (
    <>
      <main>
        <section className="on-dark relative flex h-dvh flex-col justify-end overflow-hidden bg-stone-900 text-white">
          <Header overlay tone="light" />
          <picture>
            <source media="(min-width: 1024px)" srcSet="/img/about-wide.webp" />
            <img src="/img/about-tall.webp" alt="재킷 등판 인쇄 시안. 회화나무와 문장" className="absolute inset-0 size-full object-cover" />
          </picture>
          <h1 className="relative p-4 text-[32px] leading-tight font-semibold lg:p-6 lg:text-[40px]">강의실 밖으로<br className="lg:hidden" /> 나온 한 학기</h1>
        </section>

        <section className="px-4 py-16 lg:ml-[50%] lg:px-6 lg:py-40">
          <p className="text-xl font-medium lg:text-[28px] lg:leading-tight">Lectured in Anguk. Worn everywhere.</p>
          <p className="mt-3 text-base text-stone-600">룩북과 브랜드 소개는 촬영 후에 채워요. 지금 이미지는 모두 시안이에요.</p>
        </section>

        <div className="grid grid-cols-2 gap-0.5">
          <Shot src="/img/lectured-front.webp" alt="LECTURED BY TEE 앞면 목업" />
          <Shot src="/img/lectured-back.webp" alt="LECTURED BY TEE 등판 인쇄 시안" />
        </div>
        <p className="px-4 pt-3 pb-16 text-sm font-medium lg:px-6 lg:pb-40"><Link href="/products/lectured-by-tee" className="hover:underline hover:underline-offset-4">LECTURED BY TEE</Link></p>

        <div className="grid grid-cols-2 gap-0.5">
          <Shot src="/img/windbreaker-back.webp" alt="바람막이 등판 목업" />
          <Shot src="/img/windbreaker-front.webp" alt="바람막이 앞면 목업" />
        </div>
        <div className="px-4 pt-3 pb-16 text-sm lg:ml-[50%] lg:px-6 lg:pb-40">
          <p className="font-medium"><Link href="/products/one-mind-windbreaker" className="hover:underline hover:underline-offset-4">ONE MIND WINDBREAKER</Link></p>
          <p>Every new world begins with one mind at study.</p>
          <p>등판 그래픽은 회화나무(학자수, Scholar Tree)예요.</p>
        </div>

        <div className="px-4 pb-12 lg:px-6">
          <Link href="/shop" className="flex h-13 w-full items-center justify-center bg-lime text-base font-medium text-stone-900 lg:w-60">SHOP</Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
