'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { OrderStatus } from '@/lib/order';

export type GuideOrder = {
  orderNo: string;
  customerName: string;
  subtotal: number;
  shippingFee: number;
  uniqueDiscount: number;
  amountDue: number;
  status: OrderStatus;
  expiresAt: string;
  fulfillment: string;
  items: { name: string; option: string; qty: number; lineTotal: number }[];
};

type Config = {
  bank: { name: string; account: string; holder: string };
  shipNotice: string;
  contact: string;
  tossBank: string | null;
};

const POLL_MS = 10_000;
const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;

const HEADLINE: Record<OrderStatus, (name: string) => string> = {
  pending: (n) => `${n}님, 주문이 접수되었어요`,
  paid: () => '입금이 확인되었어요',
  needs_review: () => '입금을 확인하고 있어요',
  expired: () => '입금 기한이 지났어요',
  cancelled: () => '취소된 주문이에요',
  refunded: () => '환불된 주문이에요',
};

export default function DepositGuide({ order, config, token, preview = false }: { order: GuideOrder; config: Config; token: string; preview?: boolean }) {
  const [status, setStatus] = useState<OrderStatus>(order.status);
  // 서버 렌더와 첫 클라이언트 렌더의 시각 차이로 hydration 경고가 나지 않도록 마운트 후에 시작
  const [now, setNow] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setStatus(order.status);
  }, [order.status]);

  useEffect(() => {
    setNow(Date.now());
    if (status !== 'pending') return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [status]);

  // 입금 확인 폴링: 탭이 보일 때만. 기한이 지난 뒤에도 늦은 입금이 반영되도록 끝난 상태에서만 멈춤
  useEffect(() => {
    if (preview || (status !== 'pending' && status !== 'expired' && status !== 'needs_review')) return;
    let stopped = false;

    const poll = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await fetch(`/api/orders/${order.orderNo}/status?t=${encodeURIComponent(token)}`, { cache: 'no-store' });
        if (!res.ok) return;
        const json = (await res.json()) as { status: OrderStatus };
        if (!stopped) setStatus(json.status);
      } catch {
        // 네트워크 오류는 다음 주기에 재시도
      }
    };

    const id = setInterval(poll, POLL_MS);
    document.addEventListener('visibilitychange', poll);
    return () => {
      stopped = true;
      clearInterval(id);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [status, order.orderNo, token, preview]);

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setToast(`${label} 복사했어요.`);
    } catch {
      setToast('복사하지 못했어요. 길게 눌러 복사해 주세요.');
    }
    setTimeout(() => setToast(null), 2000);
  };

  const remainingMs = now === null ? null : new Date(order.expiresAt).getTime() - now;
  const effective: OrderStatus = status === 'pending' && remainingMs !== null && remainingMs <= 0 ? 'expired' : status;
  const amount = order.amountDue.toLocaleString('ko-KR');
  const canCopyAccount = config.bank.account !== '(미정)';

  const Row = ({ k, v, strong }: { k: string; v: string; strong?: boolean }) => (
    <div className={`tnum flex justify-between gap-4 ${strong ? 'text-base font-semibold' : 'text-sm'}`}><dt className="shrink-0">{k}</dt><dd className="text-right">{v}</dd></div>
  );

  const details = (
    <section aria-label="주문 내역" className="space-y-3">
      <h2 className="text-base font-semibold">주문 내역</h2>
      <ul className="space-y-2">
        {order.items.map((i) => (
          <li key={`${i.name}-${i.option}-${i.lineTotal}`} className="text-sm">
            <div className="tnum flex justify-between gap-4"><span>{i.name} {i.qty}개</span><span className="shrink-0">{won(i.lineTotal)}</span></div>
            {i.option && <p className="text-stone-600">{i.option}</p>}
          </li>
        ))}
      </ul>
      <dl className="space-y-1">
        <Row k="상품 금액" v={won(order.subtotal)} />
        <Row k={order.fulfillment === 'pickup' ? '배송비 (현장 수령)' : '배송비'} v={won(order.shippingFee)} />
        <Row k="주문 확인용 할인" v={`−${won(order.uniqueDiscount)}`} />
        <Row k="최종 금액" v={won(order.amountDue)} strong />
      </dl>
      <p className="text-sm text-stone-600">주문 확인용 할인은 입금자를 금액으로 찾아내기 위해 주문마다 다르게 붙는 금액이에요.</p>
      <p className="text-sm text-stone-600">{config.shipNotice}</p>
    </section>
  );

  return (
    <main className="px-4 pt-4 pb-12 lg:px-6">
      <header className="mb-6">
        <p className="tnum text-sm">주문번호 {order.orderNo}</p>
        <h1 className="text-[28px] leading-tight font-semibold">{HEADLINE[effective](order.customerName)}</h1>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 text-sm text-stone-600">
          <span>입금 안내를 메일로 보냈어요.</span>
          <button type="button" onClick={() => copy(window.location.href, '이 페이지 링크를')} className="min-h-11 underline underline-offset-4">이 페이지 링크 복사</button>
        </div>
      </header>

      <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="space-y-8">
          {effective === 'pending' && (
            <>
              <section aria-label="입금하실 금액" className="space-y-2">
                <p className="text-base">입금하실 금액</p>
                <p className="tnum text-[40px] leading-none font-semibold">
                  {amount.slice(0, -3)}<span className="bg-lime px-1 text-stone-900">{amount.slice(-3)}</span>원
                </p>
                <p className="text-sm">끝자리까지 정확히 입금해야 자동으로 확인돼요.</p>
                <button type="button" onClick={() => copy(String(order.amountDue), '금액을')} className="h-13 w-full bg-lime text-base font-medium text-stone-900">금액 복사</button>
              </section>

              <section aria-label="입금 계좌" className="space-y-2">
                <dl className="space-y-1">
                  <Row k="은행" v={config.bank.name} />
                  <Row k="계좌번호" v={config.bank.account} />
                  <Row k="예금주" v={config.bank.holder} />
                </dl>
                <button type="button" disabled={!canCopyAccount} onClick={() => copy(config.bank.account.replace(/-/g, ''), '계좌번호를')} className="h-13 w-full bg-stone-900 text-base font-medium text-white disabled:bg-stone-200 disabled:text-stone-600">계좌번호 복사</button>
                {config.tossBank && (
                  // ponytail: 토스 공식 문서가 없는 링크임. 실기기 확인 전에는 TOSS_BANK_NAME을 비워 둠. 금액이 안 채워질 때를 대비해 먼저 복사함
                  <a href={`supertoss://send?bank=${encodeURIComponent(config.tossBank)}&accountNo=${encodeURIComponent(config.bank.account.replace(/-/g, ''))}&amount=${order.amountDue}`} onClick={() => copy(String(order.amountDue), '금액을')} className="flex h-13 w-full items-center justify-center bg-stone-200 text-base font-medium text-stone-900 lg:hidden">토스로 보내기</a>
                )}
              </section>

              <section aria-label="입금 기한" className="space-y-2">
                <dl className="space-y-1">
                  <Row k="입금 기한" v={formatDeadline(order.expiresAt)} />
                  <Row k="남은 시간" v={formatRemaining(remainingMs)} />
                </dl>
                <p className="text-sm text-stone-600">입금자명을 주문자 이름과 같게 하면 가장 빠르게 확인돼요.</p>
                <p className="text-sm text-stone-600">기한이 지나면 주문이 자동으로 취소돼요.</p>
              </section>
            </>
          )}

          {effective === 'paid' && <p className="text-base">{order.fulfillment === 'pickup' ? '12/12 현장에서 전달해요. 받을 때 주문번호를 보여 주세요.' : '제작이 끝나면 발송해요.'} 확인 메일을 보내 드렸어요.</p>}
          {effective === 'needs_review' && <p className="text-base">기한이 지난 뒤 입금이 들어왔어요. 영업일 기준 1일 안에 결과를 메일로 알려 드려요.</p>}
          {effective === 'expired' && (
            <>
              <p className="text-base">주문이 취소되었어요. 이미 입금하셨다면 아래로 알려 주세요. 문의 {config.contact}</p>
              <Link href="/shop" className="flex h-13 items-center justify-center bg-lime text-base font-medium text-stone-900">다시 주문하기</Link>
            </>
          )}
          {(effective === 'cancelled' || effective === 'refunded') && <p className="text-base">문의 {config.contact}</p>}
        </div>

        {details}
      </div>

      <div role="status" aria-live="polite" className={`fixed inset-x-4 bottom-4 z-20 bg-stone-900 p-3 text-center text-sm text-white lg:left-auto lg:w-80 ${toast ? '' : 'hidden'}`}>{toast}</div>
    </main>
  );
}

function formatDeadline(iso: string) {
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

function formatRemaining(ms: number | null) {
  if (ms === null) return '';
  if (ms <= 0) return '기한 지남';
  const s = Math.floor(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}
