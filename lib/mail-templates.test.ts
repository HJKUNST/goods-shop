import assert from 'node:assert/strict';
import { test } from 'node:test';
import { orderReceivedMail } from './mail-templates.ts';

test('고객 입력을 이스케이프하고 금액과 계좌를 포함함', () => {
  const m = orderReceivedMail(
    { orderNo: '1107-A2B3', customerName: '<b>김', amountDue: 81680, expiresAt: '2026-11-08T05:30:00Z', guideUrl: 'https://x.test/orders/1?t="a' },
    { bank: { name: '은행', account: '1-2', holder: '주' }, shipNotice: '발송 안내', contact: 'c' },
  );
  assert.ok(m.html.includes('&lt;b&gt;김'));
  assert.ok(!m.html.includes('<b>김'));
  assert.ok(m.html.includes('t=&quot;a'));
  assert.ok(m.text.includes('81,680원'));
  assert.ok(m.text.includes('은행 1-2'));
});
