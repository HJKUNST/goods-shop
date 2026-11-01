import type { Metadata } from 'next';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { addDepositText, cancelOrder, linkDeposit, refundOrder } from './actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '관리자', robots: { index: false, follow: false } };

const STATUSES = ['pending', 'needs_review', 'paid', 'expired', 'cancelled', 'refunded'] as const;
const LABEL: Record<string, string> = {
  pending: '입금 대기', needs_review: '확인 필요', paid: '입금 완료', expired: '기한 지남', cancelled: '취소', refunded: '환불',
};
const won = (n: number | null) => (n === null ? '금액 없음' : `${n.toLocaleString('ko-KR')}원`);
const at = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso)) : '';

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ status?: string; m?: string }> }) {
  const { status, m } = await searchParams;

  let query = supabaseAdmin
    .from('orders')
    .select('id, order_no, customer_name, phone, amount_due, status, fulfillment, depositor_mismatch, wants_escrow, cash_receipt_no, admin_note, created_at, order_lines(label, qty)')
    .order('created_at', { ascending: false })
    .limit(500);
  if (status && (STATUSES as readonly string[]).includes(status)) query = query.eq('status', status as (typeof STATUSES)[number]);

  const [orders, queue, last] = await Promise.all([
    query,
    supabaseAdmin
      .from('deposits')
      .select('id, raw_text, amount, depositor_name, received_at, match_result, matched_order_id, orders(order_no)')
      .in('match_result', ['unmatched', 'parse_failed', 'late_expired'])
      .order('created_at', { ascending: false })
      .limit(100),
    supabaseAdmin.from('deposits').select('created_at').order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (orders.error) throw orders.error;
  if (queue.error) throw queue.error;

  return (
    <main style={{ fontFamily: 'sans-serif', fontSize: 14, padding: 16, maxWidth: 1200, margin: '0 auto' }}>
      <h1>주문 관리</h1>
      {m && <p role="status"><strong>{m}</strong></p>}
      <p>
        마지막 문자 수신: <strong>{last.data ? at(last.data.created_at) : '아직 없음'}</strong>. 판매 중 오래 끊겨 있으면 문자 전달 휴대폰을 확인하세요.
      </p>
      <p>
        내려받기: <a href="/api/admin/export?type=items">발주 수량</a> <a href="/api/admin/export?type=shipping">택배 목록</a> <a href="/api/admin/export?type=pickup">현장 수령 목록</a>
      </p>

      <h2>문자 직접 입력</h2>
      <form action={addDepositText}>
        <textarea name="raw" rows={3} style={{ width: '100%' }} aria-label="은행 입금 문자 내용" />
        <button>문자 처리</button>
      </form>

      <h2>확인 큐 ({queue.data.length})</h2>
      {queue.data.length === 0 && <p>확인할 입금이 없어요.</p>}
      {queue.data.map((d) => (
        <form key={d.id} action={linkDeposit} style={{ padding: '8px 0', borderBottom: '1px solid #1c1917' }}>
          <input type="hidden" name="depositId" value={d.id} />
          <div><strong>{won(d.amount)}</strong> {d.depositor_name ?? '이름 없음'} {at(d.received_at)} [{d.match_result}] {(d.orders as unknown as { order_no: string } | null)?.order_no}</div>
          <div>{d.raw_text}</div>
          <input name="orderNo" placeholder="주문번호" aria-label="연결할 주문번호" required defaultValue={(d.orders as unknown as { order_no: string } | null)?.order_no ?? ''} />
          <label> <input type="checkbox" name="force" /> 금액 불일치 허용</label> <button>입금 연결하고 확정</button>
        </form>
      ))}

      <h2>주문 ({orders.data.length})</h2>
      <p>
        <a href="/admin">전체</a> {STATUSES.map((s) => <a key={s} href={`/admin?status=${s}`} style={{ marginRight: 8 }}>{LABEL[s]}</a>)}
      </p>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr><th align="left">주문</th><th align="left">주문자</th><th align="left">구성</th><th align="right">입금액</th><th align="left">상태</th><th align="left">처리</th></tr>
        </thead>
        <tbody>
          {orders.data.map((o) => (
            <tr key={o.id} style={{ verticalAlign: 'top', borderTop: '1px solid #1c1917' }}>
              <td>{o.order_no}<br />{at(o.created_at)}</td>
              <td>{o.customer_name}<br />{o.phone}<br />{o.fulfillment === 'pickup' ? '현장 수령' : '택배'}{o.cash_receipt_no && <><br />현금영수증 {o.cash_receipt_no}</>}{o.wants_escrow && <><br />에스크로 요청</>}</td>
              <td>{o.order_lines.map((l, i) => <div key={i}>{l.label} {l.qty}개</div>)}</td>
              <td align="right">{won(o.amount_due)}</td>
              <td>{LABEL[o.status]}{o.depositor_mismatch && <><br /><strong>입금자명 다름</strong></>}{o.admin_note && <><br />{o.admin_note}</>}</td>
              <td>
                {(o.status === 'pending' || o.status === 'needs_review') && (
                  <form action={cancelOrder}>
                    <input type="hidden" name="id" value={o.id} />
                    <input name="note" placeholder="사유" aria-label="취소 사유" /> <button>취소</button>
                  </form>
                )}
                {o.status === 'paid' && (
                  <form action={refundOrder}>
                    <input type="hidden" name="id" value={o.id} />
                    <input name="note" placeholder="환불일, 계좌, 금액" aria-label="환불 기록" required /> <button>환불 기록</button>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
