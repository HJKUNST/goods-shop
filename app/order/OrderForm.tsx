'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { DIRECT_KEY, readDirect, useCart } from '@/components/Cart';
import { isStickersOnly, lineDetails, linePrice, lineTitle, subtotal, toApiLines, type CartItem } from '@/lib/cart';
import { SHIPPING_FEE, won } from '@/lib/catalog';

const PHONE = /^01[016789]-?\d{3,4}-?\d{4}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const API_ERROR: Record<string, string> = {
  sale_closed: '주문이 마감되었어요.',
  not_configured: '지금은 주문을 받을 수 없어요. 잠시 후 다시 시도해 주세요.',
  too_many_pending: '입금을 기다리는 주문이 이미 3건 있어요. 입금하거나 기한이 지난 뒤 다시 주문해 주세요.',
  busy_try_again: '주문이 몰리고 있어요. 잠시 후 다시 시도해 주세요.',
  unavailable_variant: '판매하지 않는 상품이 담겨 있어요. 장바구니를 확인해 주세요.',
  unavailable_bundle: '판매하지 않는 묶음이 담겨 있어요. 장바구니를 확인해 주세요.',
  invalid_bundle_slots: '묶음 구성이 맞지 않아요. 삭제한 뒤 다시 담아 주세요.',
};

function Field({ name, label, error, help, children }: { name: string; label: string; error?: string; help?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={name} className="block text-sm font-medium">{label}</label>
      {children}
      {help && <p id={`${name}-help`} className="mt-1 text-sm text-stone-600">{help}</p>}
      {error && <p id={`${name}-error`} role="alert" className="mt-1 text-sm font-medium">{error}</p>}
    </div>
  );
}

export default function OrderForm({ demo, shipNotice }: { demo: boolean; shipNotice: string }) {
  const { items: cart, ready, clear } = useCart();
  const params = useSearchParams();
  const router = useRouter();
  const direct = params.get('direct') === '1';
  const [directItems, setDirectItems] = useState<CartItem[]>([]);
  const [how, setHow] = useState<'delivery' | 'pickup'>('delivery');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 브라우저 저장값은 마운트 후에 읽음
    if (direct) setDirectItems(readDirect());
  }, [direct]);

  const items = direct ? directItems : cart;
  const sub = subtotal(items);
  const fee = how === 'delivery' ? SHIPPING_FEE : 0;
  const input = (name: string) => ({
    id: name,
    name,
    'aria-invalid': !!errors[name],
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
    className: 'mt-1 w-full border-b border-stone-900 bg-transparent py-2 text-base',
  });

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? '').trim();
    const next: Record<string, string> = {};
    if (!v('customerName')) next.customerName = '이름을 적어 주세요.';
    if (!PHONE.test(v('phone'))) next.phone = '휴대폰 번호를 010-0000-0000 형식으로 적어 주세요.';
    if (!EMAIL.test(v('email'))) next.email = '이메일 주소를 확인해 주세요.';
    if (how === 'delivery') {
      if (!/^\d{5}$/.test(v('zipcode'))) next.zipcode = '우편번호 5자리를 적어 주세요.';
      if (v('address').length < 5) next.address = '받을 주소를 적어 주세요.';
    }
    for (const a of ['agreeTerms', 'agreePrivacy', 'agreePreorder']) {
      if (f.get(a) !== 'on') next[a] = '동의가 필요해요.';
    }
    setErrors(next);
    setFormError('');
    const first = Object.keys(next)[0];
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }
    if (demo) {
      router.push('/orders/preview');
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lines: toApiLines(items),
          customerName: v('customerName'),
          phone: v('phone'),
          email: v('email'),
          fulfillment: how,
          ...(how === 'delivery' ? { zipcode: v('zipcode'), address: v('address') } : {}),
          cashReceiptNo: v('cashReceiptNo'),
          wantsEscrow: f.get('wantsEscrow') === 'on',
          agreeTerms: true,
          agreePrivacy: true,
          agreePreorder: true,
        }),
      });
      const json = (await res.json()) as { url?: string; error?: string; fields?: Record<string, string[]> };
      if (res.status === 201 && json.url) {
        if (direct) {
          try { sessionStorage.removeItem(DIRECT_KEY); } catch { /* 지우지 못해도 주문에는 영향 없음 */ }
        } else {
          clear();
        }
        window.location.assign(json.url);
        return;
      }
      if (json.fields) setErrors(Object.fromEntries(Object.entries(json.fields).map(([k, m]) => [k, m[0]])));
      setFormError(API_ERROR[json.error ?? ''] ?? '주문하지 못했어요. 입력한 내용을 확인하고 다시 시도해 주세요.');
    } catch {
      setFormError('연결이 끊겼어요. 주문 조회에서 접수 여부를 확인한 뒤 다시 시도해 주세요.');
    }
    setBusy(false);
  }

  if (!ready) return null;
  if (items.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-base">담긴 상품이 없어요.</p>
        <Link href="/shop" className="flex h-13 items-center justify-center bg-lime text-base font-medium lg:w-60">SHOP</Link>
      </div>
    );
  }

  const check = (name: string, label: ReactNode) => (
    <div>
      <label className="flex min-h-11 items-start gap-2 py-2.5 text-sm">
        <input id={name} name={name} type="checkbox" className="size-5 shrink-0 accent-stone-900" aria-describedby={errors[name] ? `${name}-error` : undefined} />
        <span>{label}</span>
      </label>
      {errors[name] && <p id={`${name}-error`} role="alert" className="text-sm font-medium">{errors[name]}</p>}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="grid gap-10 lg:grid-cols-2 lg:gap-16">
      <div className="space-y-8">
        <section>
          <h2 className="text-base font-semibold">받는 방법</h2>
          <div role="radiogroup" aria-label="받는 방법" className="flex gap-5">
            {([['delivery', `택배 ${won(SHIPPING_FEE)}`], ['pickup', '12/12 현장 수령 무료']] as const).map(([k, l]) => (
              <button key={k} type="button" role="radio" aria-checked={how === k} onClick={() => setHow(k)} className={`min-h-11 text-base ${how === k ? 'font-semibold underline underline-offset-4' : ''}`}>{l}</button>
            ))}
          </div>
          {how === 'pickup' && <p className="text-sm text-stone-600">12/12 현장에서 받아요. 장소 (미정). 받을 때 주문번호를 보여 주세요.</p>}
          {how === 'delivery' && isStickersOnly(items) && (
            <p className="text-sm text-stone-600">스티커만 주문한다면 현장 수령으로 배송비 {won(SHIPPING_FEE)}을 아낄 수 있어요.</p>
          )}
        </section>

        <section className="space-y-5">
          <Field name="customerName" label="이름" error={errors.customerName} help="입금자명과 같으면 가장 빨리 확인돼요."><input {...input('customerName')} autoComplete="name" maxLength={30} /></Field>
          <Field name="phone" label="휴대폰 번호" error={errors.phone}><input {...input('phone')} type="tel" inputMode="tel" autoComplete="tel" /></Field>
          <Field name="email" label="이메일" error={errors.email} help="입금 안내를 메일로 보내 드려요."><input {...input('email')} type="email" autoComplete="email" maxLength={120} /></Field>
          {how === 'delivery' && (
            <>
              <Field name="zipcode" label="우편번호" error={errors.zipcode}><input {...input('zipcode')} inputMode="numeric" autoComplete="postal-code" maxLength={5} /></Field>
              <Field name="address" label="주소" error={errors.address}><input {...input('address')} autoComplete="street-address" maxLength={200} /></Field>
            </>
          )}
          <Field name="cashReceiptNo" label="현금영수증 번호 (선택)"><input {...input('cashReceiptNo')} inputMode="numeric" maxLength={20} /></Field>
        </section>

        <section>
          <h2 className="text-base font-semibold">구매안전서비스</h2>
          {check('wantsEscrow', '이용할게요. 제공 방법 (미정)')}
        </section>

        <section>
          <h2 className="text-base font-semibold">동의</h2>
          {check('agreeTerms', <>이용약관에 동의해요 (<Link href="/legal/terms" target="_blank" className="underline underline-offset-4">보기</Link>)</>)}
          {check('agreePrivacy', <>개인정보 수집과 이용에 동의해요 (<Link href="/legal/privacy" target="_blank" className="underline underline-offset-4">보기</Link>)</>)}
          {check('agreePreorder', `예약판매 상품임을 확인했어요. ${shipNotice}`)}
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <h2 className="text-base font-semibold">주문 내역</h2>
        <ul className="space-y-3">
          {items.map((i, n) => (
            <li key={n} className="text-sm">
              <div className="tnum flex justify-between gap-3"><span>{lineTitle(i)} {i.qty}개</span><span className="shrink-0">{won(linePrice(i))}</span></div>
              {lineDetails(i).map((d) => <p key={d} className="text-stone-600">{d}</p>)}
            </li>
          ))}
        </ul>
        <dl className="tnum space-y-1 text-sm">
          <div className="flex justify-between"><dt>상품 금액</dt><dd>{won(sub)}</dd></div>
          <div className="flex justify-between"><dt>배송비</dt><dd>{won(fee)}</dd></div>
          <div className="flex justify-between text-base font-semibold"><dt>합계</dt><dd>{won(sub + fee)}</dd></div>
        </dl>
        <p className="text-sm text-stone-600">주문하면 주문 확인용 할인이 붙어 입금액이 조금 줄어요. 정확한 금액은 다음 화면에서 보여 드려요.</p>
        {formError && <p role="alert" className="text-sm font-medium">{formError}</p>}
        <button disabled={busy} className="h-13 w-full bg-lime text-base font-medium text-stone-900 disabled:bg-stone-200 disabled:text-stone-600">{busy ? '주문하는 중' : '주문하고 입금 안내 받기'}</button>
        {demo && <p className="text-sm text-stone-600">시연 중이라 주문이 접수되지 않고, 입금 안내 예시 화면으로 이동해요.</p>}
      </aside>
    </form>
  );
}
