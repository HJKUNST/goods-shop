'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { count } from '@/lib/cart';
import { BUNDLES, PRODUCTS, won, type Tone } from '@/lib/catalog';
import { CONTACT } from '@/lib/legal';
import { LIVE, ORDER_PERIOD, PICKUP_PLACE, SHIP_BY } from '@/lib/schedule';
import { useCart } from './Cart';

const STICKERS = [
  { src: 'sticker-14', w: 'w-36 lg:w-56', pos: 'right-4 bottom-52 lg:left-[52%] lg:top-[12%] lg:right-auto lg:bottom-auto', r: '-6deg', d: '420ms' },
  { src: 'sticker-rebellion', w: 'w-44 lg:w-64', pos: 'left-4 bottom-40 lg:left-[50%] lg:top-[46%] lg:bottom-auto', r: '-4deg', d: '500ms' },
  { src: 'sticker-03', w: 'w-24 lg:w-44', pos: 'right-6 bottom-28 lg:left-[60%] lg:top-[60%] lg:right-auto lg:bottom-auto', r: '9deg', d: '570ms' },
  { src: 'sticker-01', w: 'hidden lg:block lg:w-40', pos: 'lg:left-[50%] lg:top-[68%]', r: '-10deg', d: '640ms' },
];

function Icon({ d, label }: { d: string; label: string }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" role="img" aria-label={label}>
      <path d={d} />
    </svg>
  );
}

type Tab = 'info' | 'shop';

export default function Header({ tone = 'dark', overlay = false }: { tone?: Tone; overlay?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cart = useCart();
  const [tab, setTab] = useState<Tab>('shop');
  const [hover, setHover] = useState(PRODUCTS[3]);
  const close = () => dialog.current?.close();

  const tabClass = (on: boolean) => `text-base ${on ? 'font-semibold underline underline-offset-4' : ''}`;

  return (
    <>
      <header
        className={`flex h-14 items-center justify-between px-4 lg:px-6 ${overlay ? 'absolute inset-x-0 top-0 z-10' : ''} ${tone === 'light' ? 'on-dark text-white' : 'text-stone-900'}`}
      >
        <button type="button" onClick={() => { setTab('shop'); dialog.current?.showModal(); }} className="-m-2 p-2">
          <Icon d="M3 8H21M3 16H21" label="메뉴 열기" />
        </button>
        <Link href="/" aria-label="建明苑 메인으로" className="absolute left-1/2 -translate-x-1/2">
          <img src="/logo.svg" alt="" width="72" height="24" className={tone === 'light' ? 'invert' : ''} />
        </Link>
        <button type="button" onClick={cart.open} className="tnum -m-2 min-h-11 p-2 text-sm">CART ({count(cart.items)})</button>
      </header>

      <dialog ref={dialog} className="menu" aria-label="전체 메뉴">
        <div className="menu-wipe" aria-hidden="true" />
        <div className="menu-body relative flex min-h-dvh flex-col">
          <nav className="grid h-14 grid-cols-[1fr_1fr_1fr_auto] items-center px-4 lg:grid-cols-4 lg:px-6">
            <button type="button" className={`text-left ${tabClass(tab === 'info')}`} aria-pressed={tab === 'info'} onClick={() => setTab('info')}>판매 안내</button>
            <button type="button" className={`text-left ${tabClass(tab === 'shop')}`} aria-pressed={tab === 'shop'} onClick={() => setTab('shop')}>SHOP</button>
            <Link href="/about" className="text-base" onClick={close}>ABOUT</Link>
            <button type="button" onClick={close} className="-m-2 justify-self-end p-2">
              <Icon d="M5 5L19 19M19 5L5 19" label="메뉴 닫기" />
            </button>
          </nav>

          {tab === 'shop' ? (
            <div className="relative z-10 grid gap-6 px-4 pt-4 lg:grid-cols-4 lg:px-6 lg:pt-10">
              <section>
                <h2 className="mb-1.5 text-sm font-semibold"><Link href="/shop" onClick={close}>단품</Link></h2>
                <ul className="space-y-1">
                  {PRODUCTS.map((p) => (
                    <li key={p.slug}>
                      <Link href={`/products/${p.slug}`} onClick={close} onMouseEnter={() => setHover(p)} onFocus={() => setHover(p)} className="text-base font-medium hover:underline hover:underline-offset-4">{p.name}</Link>
                    </li>
                  ))}
                </ul>
              </section>
              <section>
                <h2 className="mb-1.5 text-sm font-semibold"><Link href="/shop#bundles" onClick={close}>묶음</Link></h2>
                <ul className="space-y-1">
                  {BUNDLES.map((b) => (
                    <li key={b.code}><Link href={`/bundles/${b.code}`} onClick={close} className="text-base font-medium hover:underline hover:underline-offset-4">{b.name} {b.nameKo}</Link></li>
                  ))}
                </ul>
              </section>
              <figure className="absolute top-10 right-6 hidden w-[calc(25vw-24px)] lg:block">
                <img src={hover.shots[0].src} alt={hover.shots[0].alt} className="aspect-[2/3] w-full object-cover" />
                <figcaption className="mt-2 text-sm font-medium">{hover.name} {won(hover.price)}</figcaption>
              </figure>
            </div>
          ) : (
            <dl className="relative z-10 max-w-xl space-y-5 px-4 pt-4 text-base lg:px-6 lg:pt-10">
              <div><dt className="font-semibold">주문</dt><dd>{LIVE ? '' : '아직 받지 않아요. '}PRE-ORDER {ORDER_PERIOD}</dd></div>
              <div><dt className="font-semibold">결제</dt><dd>무통장입금만 받아요. 주문 후 24시간 안에 입금해 주세요.</dd></div>
              <div><dt className="font-semibold">배송</dt><dd>주문당 3,000원. {SHIP_BY}까지 발송해요.</dd></div>
              <div><dt className="font-semibold">현장 수령</dt><dd>12/12 현장에서 무료로 받을 수 있어요. {PICKUP_PLACE}</dd></div>
              <div><dt className="font-semibold">문의</dt><dd>{CONTACT}</dd></div>
            </dl>
          )}

          <div aria-hidden="true">
            {STICKERS.map((s) => (
              <img key={s.src} src={`/stickers/${s.src}.webp`} alt="" className={`sticker absolute ${s.w} ${s.pos}`} style={{ '--r': s.r, '--d': s.d } as React.CSSProperties} />
            ))}
          </div>

          <div className="relative z-10 flex gap-5 px-4 pt-5 text-sm lg:px-6 lg:pt-8">
            <Link href="/orders/lookup" onClick={close} className="underline underline-offset-4">주문 조회</Link>
            <Link href="/my/orders" onClick={close} className="underline underline-offset-4">내 주문</Link>
          </div>

          <div className="mt-auto px-4 pt-48 pb-4 lg:px-6 lg:pt-10 lg:pb-6">
            <img src="/logo.svg" alt="建明苑" className="w-52 lg:w-[34vw]" />
          </div>
        </div>
      </dialog>
    </>
  );
}
