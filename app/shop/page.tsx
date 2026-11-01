import type { Metadata } from 'next';
import Card from '@/components/Card';
import Footer from '@/components/Footer';
import Header from '@/components/Header';
import VeilGrid from '@/components/VeilGrid';
import { BUNDLES, discount, PRODUCTS, won } from '@/lib/catalog';

export const metadata: Metadata = { title: 'SHOP' };
const GRID = 'grid grid-cols-2 gap-0.5 lg:grid-cols-4';

export default function Shop() {
  return (
    <>
      <Header />
      <main>
        <div className="space-y-2 px-4 pt-3 pb-5 lg:px-6">
          <h1 className="text-[28px] leading-tight font-semibold">2026 FALL</h1>
          <p className="text-base">티, 모자, 아우터, 스티커 8종과 묶음 5종. 묶음은 <a href="#bundles" className="underline underline-offset-4">아래</a>에 있어요.</p>
          <p className="text-sm text-stone-600">이미지는 시안이에요. 실물과 다를 수 있어요.</p>
        </div>
        <VeilGrid>
          <div className={GRID}>
            {PRODUCTS.map((p) => (
              <Card key={p.slug} href={`/products/${p.slug}`} src={p.shots[0].src} alt={p.shots[0].alt} tone={p.shots[0].tone} name={p.name} meta={won(p.price)} veil={p.veil} />
            ))}
          </div>
          <h2 id="bundles" className="scroll-mt-4 px-4 pt-10 pb-4 text-xl font-medium lg:px-6">묶음</h2>
          <div className={GRID}>
            {BUNDLES.map((b) => (
              <Card key={b.code} href={`/bundles/${b.code}`} src={b.image} alt={`${b.name} 구성품`} tone="dark" name={`${b.name} ${b.nameKo}`} meta={`${won(b.options[0].price)} ${discount(b.options[0])} 할인`} veil={b.veil} />
            ))}
          </div>
        </VeilGrid>
        <p className="px-4 pt-8 text-base lg:px-6"><span className="font-medium">STUDY GROUP 스터디 그룹.</span> 같은 품목 5개 이상을 기수나 모임 단위로 모아 주문할 수 있어요. 연락처 (미정)</p>
      </main>
      <Footer />
    </>
  );
}
