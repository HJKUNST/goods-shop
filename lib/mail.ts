import 'server-only';
import { getShopConfig } from './config';
import { expiredMail, orderReceivedMail, orderReceivedSms, paidMail, paidSms, type Mail, type MailOrder } from './mail-templates';
import { hitLimit } from './rate-limit';
import { sendSms } from './sms';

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

type OrderRow = { order_no: string; view_token: string; customer_name: string; email: string; phone: string; amount_due: number; expires_at: string };
export const ORDER_MAIL_COLUMNS = 'order_no, view_token, customer_name, email, phone, amount_due, expires_at';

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
type Config = ReturnType<typeof getShopConfig>;
async function sendWith(o: OrderRow, build: (o: MailOrder, c: Config) => Mail, sms?: (o: MailOrder, c: Config) => string): Promise<void> {
  try {
    const order = toMailOrder(o);
    const config = getShopConfig();
    await Promise.all([send(o.email, build(order, config)), sms && sendSms(o.phone, sms(order, config))]);
  } catch (err) {
    console.error('[mail] build failed', err);
  }
}

// 접수 문자는 입금 없이 누구나 발생시킬 수 있어 하루 상한으로 비용을 묶음. 넘으면 메일만 보냄
// 입금 확인 문자는 실제 입금이 있어야 나가므로 상한을 두지 않음
export async function sendOrderReceived(o: OrderRow): Promise<void> {
  const limit = Number(process.env.SMS_DAILY_LIMIT) || 500;
  const sms = process.env.SOLAPI_API_KEY && (await hitLimit('sms:order', limit, 86_400));
  if (process.env.SOLAPI_API_KEY && !sms) console.error('[sms] daily limit reached');
  await sendWith(o, orderReceivedMail, sms ? orderReceivedSms : undefined);
}
export const sendPaid = (o: OrderRow) => sendWith(o, paidMail, paidSms);
export const sendExpired = (o: OrderRow) => sendWith(o, expiredMail);
