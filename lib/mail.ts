import 'server-only';
import { getShopConfig } from './config';
import { expiredMail, orderReceivedMail, paidMail, type Mail, type MailOrder } from './mail-templates';

// 메일 실패가 주문이나 입금 처리를 되돌리면 안 되므로 예외를 던지지 않음. 입금 안내 화면이 상태의 기준임.
async function send(to: string, mail: Mail): Promise<void> {
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to, ...mail }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.error('[mail] send failed', res.status, await res.text());
  } catch (err) {
    console.error('[mail] send failed', err);
  }
}

type OrderRow = { order_no: string; view_token: string; customer_name: string; email: string; amount_due: number; expires_at: string };
export const ORDER_MAIL_COLUMNS = 'order_no, view_token, customer_name, email, amount_due, expires_at';

function toMailOrder(o: OrderRow): MailOrder {
  return {
    orderNo: o.order_no,
    customerName: o.customer_name,
    amountDue: o.amount_due,
    expiresAt: o.expires_at,
    guideUrl: `${process.env.SITE_URL}/orders/${o.order_no}?t=${o.view_token}`,
  };
}

// 설정 오류도 호출부로 던지지 않음
async function sendWith(o: OrderRow, build: (o: MailOrder, c: ReturnType<typeof getShopConfig>) => Mail): Promise<void> {
  try {
    await send(o.email, build(toMailOrder(o), getShopConfig()));
  } catch (err) {
    console.error('[mail] build failed', err);
  }
}

export const sendOrderReceived = (o: OrderRow) => sendWith(o, orderReceivedMail);
export const sendPaid = (o: OrderRow) => sendWith(o, paidMail);
export const sendExpired = (o: OrderRow) => sendWith(o, expiredMail);
