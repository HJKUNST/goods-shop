// 실제 은행 샘플이 아닌 임시 문자임 (BE-1). 샘플을 받으면 그 원문으로 바꿈.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDepositSms } from './deposit.ts';

const now = new Date('2026-11-08T03:00:00Z');
const dep = (s: string) => {
  const r = parseDepositSms(s, now);
  assert.equal(r.kind, 'deposit', s);
  return r as Extract<typeof r, { kind: 'deposit' }>;
};

test('금액 뒤 이름을 읽음', () => {
  const r = dep('[은행] 11/08 12:30 입금 81,680원 김철수 잔액 1,000,000원');
  assert.equal(r.amount, 81680);
  assert.equal(r.name, '김철수');
  assert.equal(r.receivedAt, '2026-11-08T03:30:00.000Z');
});

test('잔액을 금액으로 읽지 않음', () => {
  assert.equal(dep('잔액 500,000원 입금 3,000원 박영희').amount, 3000);
});

test('금액 앞에 입금이 없는 형식도 읽음', () => {
  assert.equal(dep('81,680원 입금 김철수').amount, 81680);
});

test('이름 자리에 이름이 아니면 비움', () => {
  assert.equal(dep('입금 3,000원 잔액 10,000원').name, null);
  assert.equal(dep('입금 3,000원').name, null);
});

test('출금과 무관한 문자는 무시함', () => {
  assert.equal(parseDepositSms('출금 3,000원 잔액 10,000원', now).kind, 'ignore');
  assert.equal(parseDepositSms('입금계좌로 출금 3,000원', now).kind, 'ignore');
  assert.equal(parseDepositSms('대출 안내 광고', now).kind, 'ignore');
});

test('입출금 통장 이름 때문에 무시하지 않음', () => {
  assert.equal(dep('입출금통장 입금 3,000원 김철수').amount, 3000);
  assert.equal(parseDepositSms('입출금통장 안내', now).kind, 'ignore');
});

test('취소, 정정, 금액 불명은 확정하지 않고 확인 큐로 보냄', () => {
  assert.equal(parseDepositSms('입금취소 3,000원 김철수', now).kind, 'failed');
  assert.equal(parseDepositSms('입금 정정 3,000원', now).kind, 'failed');
  assert.equal(parseDepositSms('입금이 있습니다', now).kind, 'failed');
  assert.equal(parseDepositSms('입금 3,000원 입금 4,000원', now).kind, 'failed');
  assert.equal(parseDepositSms('입금 0원', now).kind, 'failed');
});

test('없는 은행 형식이면 확정하지 않고 확인 큐로 보냄', () => {
  assert.equal(parseDepositSms('입금 3,000원 김철수', now, 'nope').kind, 'failed');
  assert.equal(parseDepositSms('입금 3,000원 김철수', now, 'constructor').kind, 'failed');
  assert.equal(parseDepositSms('입금 3,000원 김철수', now, 'generic').kind, 'deposit');
});

test('연말 문자를 연초에 받으면 작년으로 봄', () => {
  const r = parseDepositSms('12/31 23:59 입금 3,000원 김철수', new Date('2027-01-01T00:00:00Z'));
  assert.equal(r.kind === 'deposit' && r.receivedAt, '2026-12-31T14:59:00.000Z');
});

test('날짜가 없거나 잘못되면 비움', () => {
  assert.equal(dep('입금 3,000원 김철수').receivedAt, null);
  assert.equal(dep('13/40 12:00 입금 3,000원 김철수').receivedAt, null);
});
