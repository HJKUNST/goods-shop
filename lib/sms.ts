import 'server-only';
import { createHmac, randomBytes } from 'node:crypto';

// 실제 발송 미확인. Solapi 계정과 발신번호 등록 후 확인함
// 메일과 같이 실패해도 주문이나 입금 처리를 되돌리지 않음. 설정이 없으면 보내지 않음
export async function sendSms(to: string, text: string): Promise<void> {
  const { SOLAPI_API_KEY: key, SOLAPI_API_SECRET: secret, SMS_FROM: from } = process.env;
  if (!key || !secret || !from) return;

  const date = new Date().toISOString();
  const salt = randomBytes(16).toString('hex');
  const signature = createHmac('sha256', secret).update(date + salt).digest('hex');
  try {
    const res = await fetch('https://api.solapi.com/messages/v4/send-many/detail', {
      method: 'POST',
      headers: {
        Authorization: `HMAC-SHA256 apiKey=${key}, date=${date}, salt=${salt}, signature=${signature}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ messages: [{ to, from, text }] }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.error('[sms] send failed', res.status, await res.text());
  } catch (err) {
    console.error('[sms] send failed', err);
  }
}
