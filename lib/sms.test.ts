// node --conditions=react-server로 실행해야 server-only를 불러올 수 있음 (npm test)
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { afterEach, test } from 'node:test';
import { sendSms } from './sms.ts';

const realFetch = globalThis.fetch;
const realError = console.error;
afterEach(() => {
  globalThis.fetch = realFetch;
  console.error = realError;
  for (const k of ['SOLAPI_API_KEY', 'SOLAPI_API_SECRET', 'SMS_FROM']) delete process.env[k];
});

function configure() {
  process.env.SOLAPI_API_KEY = 'key';
  process.env.SOLAPI_API_SECRET = 'secret';
  process.env.SMS_FROM = '0200000000';
}

test('설정이 없으면 보내지 않음', async () => {
  let called = false;
  globalThis.fetch = (async () => { called = true; return new Response(); }) as typeof fetch;
  await sendSms('01012345678', '안내');
  assert.equal(called, false);
});

test('공식 문서 형식으로 서명하고 보냄', async () => {
  configure();
  let url = '';
  let init: RequestInit = {};
  globalThis.fetch = (async (u: string, i: RequestInit) => { url = u; init = i; return new Response('{}'); }) as typeof fetch;
  await sendSms('01012345678', '안내');

  assert.equal(url, 'https://api.solapi.com/messages/v4/send-many/detail');
  assert.deepEqual(JSON.parse(String(init.body)), { messages: [{ to: '01012345678', from: '0200000000', text: '안내' }] });
  const auth = (init.headers as Record<string, string>).Authorization;
  const m = auth.match(/^HMAC-SHA256 apiKey=key, date=(\S+), salt=(\S+), signature=(\S+)$/);
  assert.ok(m, auth);
  assert.ok(m[2].length >= 12 && m[2].length <= 64);
  assert.equal(m[3], createHmac('sha256', 'secret').update(m[1] + m[2]).digest('hex'));
});

test('발송이 실패해도 예외를 던지지 않음', async () => {
  configure();
  const logged: unknown[] = [];
  console.error = (...a: unknown[]) => { logged.push(a); };
  globalThis.fetch = (async () => new Response('bad', { status: 400 })) as typeof fetch;
  await sendSms('01012345678', '안내');
  globalThis.fetch = (async () => { throw new Error('down'); }) as typeof fetch;
  await sendSms('01012345678', '안내');
  assert.equal(logged.length, 2);
});
