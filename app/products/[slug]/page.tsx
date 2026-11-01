import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Footer from '@/components/Footer';
import Header from '@/components/Header';
import Locked from '@/components/Locked';
import SizePicker from '@/components/SizePicker';
import { bundlesWith, discount, product, PRODUCTS, won } from '@/lib/catalog';

export const dynamicParams = false;
export const generateStaticParams = () => PRODUCTS.map((p) => ({ slug: p.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  return { title: product((await params).slug)?.name };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = product((await params).slug);
  if (!p) notFound();
  const bundles = bundlesWith(p.slug);

  return (
    <>
      <Header />
      <main className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-0.5">
        <div className="flex snap-x snap-mandatory gap-0.5 overflow-x-auto lg:block lg:space-y-0.5 lg:overflow-visible">
          {p.shots.map((s, i) => (
            <figure key={s.src} className={`relative w-full shrink-0 snap-start ${s.tone === 'light' ? 'text-white' : 'text-stone-900'}`}>
              <img src={s.src} alt={s.alt} loading={i ? 'lazy' : 'eager'} className="aspect-[2/3] w-full object-cover" />
              <figcaption className="absolute top-3 right-3 text-sm">시안, {s.view}</figcaption>
              {p.shots.length > 1 && <span className="tnum absolute bottom-3 left-3 text-sm lg:hidden">{i + 1} / {p.shots.length}</span>}
            </figure>
          ))}
        </div>

        <div className="space-y-6 px-4 pt-5 pb-8 lg:sticky lg:top-0 lg:px-16 lg:pt-8">
          <div>
            <h1 className="text-[28px] leading-tight font-semibold">{p.name}</h1>
            <p className="text-base">{p.nameKo}</p>
            <p className="tnum mt-2 text-xl font-medium">{won(p.price)}</p>
          </div>

          {p.sized && (
            <div>
              <p className="text-sm font-semibold">사이즈</p>
              <SizePicker label={p.name} />
              <p className="text-sm text-stone-600">사이즈 구성과 치수표는 준비 중이에요. 위 값은 예시예요.</p>
            </div>
          )}

          <Locked />

          <section>
            <h2 className="mb-1 text-sm font-semibold">이 상품</h2>
            {p.about.map((t) => <p key={t} className="text-sm">{t}</p>)}
            <p className="text-sm text-stone-600">이미지는 시안이에요. 실물과 다를 수 있어요.</p>
          </section>

          <section>
            <h2 className="mb-1 text-sm font-semibold">수령</h2>
            <p className="text-sm">발송일 (미정). 배송비는 주문당 3,000원, 12/12 현장 수령은 무료예요.</p>
          </section>

          {bundles.length > 0 && (
            <section>
              <h2 className="mb-1 text-sm font-semibold">이 상품이 들어간 묶음</h2>
              <ul className="space-y-1">
                {bundles.map((b) => (
                  <li key={b.code} className="text-sm">
                    <Link href={`/bundles/${b.code}`} className="font-medium underline underline-offset-4">{b.name} {b.nameKo}</Link>
                    <span className="tnum block">{won(b.options[0].price)} {discount(b.options[0])} 할인</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
