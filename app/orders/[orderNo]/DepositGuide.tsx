'use client';

import { useEffect, useState } from 'react';
import type { OrderStatus } from '@/lib/order';
import styles from './DepositGuide.module.css';

export type GuideOrder = {
  orderNo: string;
  customerName: string;
  subtotal: number;
  shippingFee: number;
  uniqueDiscount: number;
  amountDue: number;
  status: OrderStatus;
  expiresAt: string;
  wantsEscrow: boolean;
  items: { name: string; option: string; qty: number; lineTotal: number }[];
};

type Config = {
  bank: { name: string; account: string; holder: string };
  shipNotice: string;
  contact: string;
  escrowGuideUrl: string | null;
};

const POLL_MS = 10_000;
const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;

export default function DepositGuide({
  order,
  config,
  token,
}: {
  order: GuideOrder;
  config: Config;
  token: string;
}) {
  const [status, setStatus] = useState<OrderStatus>(order.status);
  // 서버 렌더와 첫 클라이언트 렌더의 시각 차이로 hydration 경고가 나지 않도록 마운트 후에 시작
  const [now, setNow] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // 남은 시간 표시용 1초 타이머
  useEffect(() => {
    setNow(Date.now());
    if (status !== 'pending') return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [status]);

  // 입금 확인 폴링: 탭이 보일 때만. 기한이 지난 뒤에도 늦은 입금이 반영되도록 끝난 상태에서만 멈춤
  useEffect(() => {
    if (status !== 'pending' && status !== 'expired' && status !== 'needs_review') return;
    let stopped = false;

    const poll = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await fetch(
          `/api/orders/${order.orderNo}/status?t=${encodeURIComponent(token)}`,
          { cache: 'no-store' },
        );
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
  }, [status, order.orderNo, token]);

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setToast(`${label} 복사됨`);
    } catch {
      setToast('복사에 실패했습니다. 길게 눌러 복사해 주세요.');
    }
    setTimeout(() => setToast(null), 1800);
  };

  const remainingMs = now === null ? null : new Date(order.expiresAt).getTime() - now;
  const effective: OrderStatus =
    status === 'pending' && remainingMs !== null && remainingMs <= 0 ? 'expired' : status;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>주문번호 {order.orderNo}</p>
        <StatusHeadline status={effective} name={order.customerName} />
      </header>

      {effective === 'pending' && (
        <>
          <section className={styles.amountCard} aria-labelledby="amount-label">
            <p id="amount-label" className={styles.label}>
              입금하실 금액
            </p>
            <Amount value={order.amountDue} />
            <p className={styles.hint}>
              끝자리까지 정확히 입금해 주셔야 자동으로 확인됩니다.
            </p>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={() => copy(String(order.amountDue), '금액')}
            >
              금액 복사
            </button>
          </section>

          <section className={styles.card} aria-label="입금 계좌">
            <dl className={styles.rows}>
              <Row k="은행" v={config.bank.name} />
              <Row k="계좌번호" v={config.bank.account} mono />
              <Row k="예금주" v={config.bank.holder} />
            </dl>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => copy(config.bank.account.replace(/-/g, ''), '계좌번호')}
            >
              계좌번호 복사
            </button>
          </section>

          <section className={styles.card} aria-label="입금 기한">
            <dl className={styles.rows}>
              <Row k="입금 기한" v={formatDeadline(order.expiresAt)} />
              <Row k="남은 시간" v={formatRemaining(remainingMs)} mono />
            </dl>
          </section>

          <ul className={styles.notes}>
            <li>
              입금자명은 주문자명(<strong>{order.customerName}</strong>)과 같게 해 주시면
              가장 빠르게 확인됩니다.
            </li>
            <li>기한이 지나면 주문이 자동 취소되며, 다시 주문해 주셔야 합니다.</li>
            {order.wantsEscrow && (
              <li>
                구매안전서비스(에스크로) 이용을 선택하셨습니다.
                {config.escrowGuideUrl ? (
                  <>
                    {' '}
                    <a href={config.escrowGuideUrl} target="_blank" rel="noreferrer">
                      이용 방법 보기
                    </a>
                  </>
                ) : (
                  ' 이용 방법은 접수 메일로 안내드립니다.'
                )}
              </li>
            )}
          </ul>
        </>
      )}

      {effective === 'paid' && (
        <section className={styles.card}>
          <p className={styles.body}>{config.shipNotice}</p>
          <p className={styles.bodyQuiet}>발송 시 송장번호를 메일로 보내드립니다.</p>
        </section>
      )}

      {effective === 'needs_review' && (
        <section className={styles.card}>
          <p className={styles.body}>
            입금 내역을 확인하고 있습니다. 영업일 기준 1일 안에 결과를 메일로 안내드립니다.
          </p>
        </section>
      )}

      {(effective === 'expired' || effective === 'cancelled' || effective === 'refunded') && (
        <section className={styles.card}>
          <p className={styles.body}>
            {effective === 'expired'
              ? '입금 기한이 지나 주문이 취소되었습니다. 이미 입금하셨다면 아래 연락처로 알려 주세요.'
              : '취소된 주문입니다.'}
          </p>
          <p className={styles.bodyQuiet}>문의: {config.contact}</p>
        </section>
      )}

      <section className={styles.card} aria-label="주문 내역">
        <ul className={styles.items}>
          {order.items.map((i) => (
            <li key={`${i.name}-${i.option}-${i.lineTotal}`}>
              <span>
                {i.name}
                <span className={styles.option}>
                  {[i.option, `${i.qty}개`].filter(Boolean).join(', ')}
                </span>
              </span>
              <span className={styles.mono}>{won(i.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className={styles.rows}>
          <Row k="상품 금액" v={won(order.subtotal)} mono />
          <Row k="배송비" v={won(order.shippingFee)} mono />
          <Row k="주문 확인용 할인" v={`−${won(order.uniqueDiscount)}`} mono />
          <Row k="최종 금액" v={won(order.amountDue)} mono strong />
        </dl>
        <p className={styles.bodyQuiet}>{config.shipNotice}</p>
      </section>

      <div className={styles.toast} role="status" aria-live="polite">
        {toast}
      </div>
    </main>
  );
}

function StatusHeadline({ status, name }: { status: OrderStatus; name: string }) {
  const text: Record<OrderStatus, string> = {
    pending: `${name}님, 주문이 접수되었습니다`,
    paid: '입금이 확인되었습니다',
    needs_review: '입금을 확인하고 있습니다',
    expired: '입금 기한이 지났습니다',
    cancelled: '취소된 주문입니다',
    refunded: '환불된 주문입니다',
  };
  return <h1 className={styles.title}>{text[status]}</h1>;
}

function Amount({ value }: { value: number }) {
  // 끝 3자리를 강조해 "정확한 금액"임을 시각적으로 전달
  const s = value.toLocaleString('ko-KR');
  const head = s.slice(0, -3);
  const tail = s.slice(-3);
  return (
    <p className={styles.amount}>
      {head}
      <span className={styles.amountTail}>{tail}</span>
      <span className={styles.amountUnit}>원</span>
    </p>
  );
}

function Row({
  k,
  v,
  mono,
  strong,
}: {
  k: string;
  v: string;
  mono?: boolean;
  strong?: boolean;
}) {
  return (
    <div className={styles.row}>
      <dt>{k}</dt>
      <dd className={`${mono ? styles.mono : ''} ${strong ? styles.strong : ''}`}>{v}</dd>
    </div>
  );
}

function formatDeadline(iso: string) {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: 'long',
    day: 'numeric',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

function formatRemaining(ms: number | null) {
  if (ms === null) return '--:--:--';
  if (ms <= 0) return '00:00:00';
  const total = Math.floor(ms / 1000);
  const h = String(Math.floor(total / 3600)).padStart(2, '0');
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const sec = String(total % 60).padStart(2, '0');
  return `${h}:${m}:${sec}`;
}
