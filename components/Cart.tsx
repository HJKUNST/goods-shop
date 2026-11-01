'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { addItem, count, itemKey, lineDetails, lineHref, linePrice, lineTitle, removeItem, sanitize, setQty, subtotal, MAX_QTY, type CartItem } from '@/lib/cart';
import { won } from '@/lib/catalog';

const KEY = 'goods-shop-cart';
export const DIRECT_KEY = 'goods-shop-direct';

function read(store: Storage | undefined, key: string): CartItem[] {
  try {
    return sanitize(JSON.parse(store?.getItem(key) ?? '[]'));
  } catch {
    return [];
  }
}
export const readDirect = () => read(typeof sessionStorage === 'undefined' ? undefined : sessionStorage, DIRECT_KEY);

type Cart = {
  items: CartItem[];
  ready: boolean;
  add: (item: CartItem) => void;
  buyNow: (item: CartItem) => void;
  clear: () => void;
  open: () => void;
};
const Ctx = createContext<Cart | null>(null);
export const useCart = () => useContext(Ctx)!;

export default function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const panel = useRef<HTMLDialogElement>(null);
  const router = useRouter();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 서버 렌더와 맞추기 위해 마운트 후 읽음
    setItems(read(localStorage, KEY));
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      // 저장이 막힌 브라우저에서는 이 페이지에서만 유지됨
    }
  }, [items, ready]);

  const close = () => panel.current?.close();
  const open = useCallback(() => panel.current?.showModal(), []);
  const value = useMemo<Cart>(() => ({
    items,
    ready,
    add: (item) => { setItems((c) => addItem(c, item)); panel.current?.showModal(); },
    buyNow: (item) => {
      try { sessionStorage.setItem(DIRECT_KEY, JSON.stringify([item])); } catch { /* 저장이 막히면 장바구니로 대체 */ setItems((c) => addItem(c, item)); router.push('/order'); return; }
      router.push('/order?direct=1');
    },
    clear: () => setItems([]),
    open,
  }), [items, ready, open, router]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <dialog ref={panel} className="cart" aria-label="장바구니" onClick={(e) => { if (e.target === panel.current) close(); }}>
        <div className="flex h-full flex-col">
          <div className="flex h-14 shrink-0 items-center justify-between px-4">
            <h2 className="text-base font-semibold">CART ({count(items)})</h2>
            <button type="button" onClick={close} className="-m-2 p-2" aria-label="장바구니 닫기">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M5 5L19 19M19 5L5 19" /></svg>
            </button>
          </div>
          {items.length === 0 ? (
            <div className="space-y-4 px-4 pt-6">
              <p className="text-xl font-medium">장바구니가 비어 있어요.</p>
              <Link href="/shop" onClick={close} className="flex h-13 items-center justify-center bg-lime text-base font-medium">SHOP</Link>
            </div>
          ) : (
            <>
              <ul className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 pt-2 pb-6">
                {items.map((i) => {
                  const key = itemKey(i);
                  return (
                    <li key={key}>
                      <div className="flex justify-between gap-3 text-base font-medium">
                        <Link href={lineHref(i)} onClick={close} className="hover:underline hover:underline-offset-4">{lineTitle(i)}</Link>
                        <span className="tnum shrink-0">{won(linePrice(i))}</span>
                      </div>
                      {lineDetails(i).map((d) => <p key={d} className="text-sm text-stone-600">{d}</p>)}
                      <div className="mt-1 flex items-center">
                        <button type="button" aria-label={`${lineTitle(i)} 수량 줄이기`} disabled={i.qty <= 1} onClick={() => setItems((c) => setQty(c, key, i.qty - 1))} className="-ml-3 size-11 text-base disabled:text-stone-500">−</button>
                        <span className="tnum w-6 text-center text-base" aria-live="polite">{i.qty}</span>
                        <button type="button" aria-label={`${lineTitle(i)} 수량 늘리기`} disabled={i.qty >= MAX_QTY} onClick={() => setItems((c) => setQty(c, key, i.qty + 1))} className="size-11 text-base disabled:text-stone-500">+</button>
                        <button type="button" onClick={() => setItems((c) => removeItem(c, key))} className="ml-3 min-h-11 text-sm underline underline-offset-4" aria-label={`${lineTitle(i)} 삭제`}>삭제</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="shrink-0 space-y-2 p-4">
                <div className="tnum flex justify-between text-base font-semibold"><span>상품 금액</span><span>{won(subtotal(items))}</span></div>
                <p className="text-sm text-stone-600">사이즈를 바꾸려면 삭제한 뒤 다시 담아 주세요. 배송비는 주문서에서 정해져요.</p>
                <Link href="/order" onClick={close} className="flex h-13 items-center justify-center bg-lime text-base font-medium">주문하기</Link>
              </div>
            </>
          )}
        </div>
      </dialog>
    </Ctx.Provider>
  );
}
