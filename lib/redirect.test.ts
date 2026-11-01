import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeOrderNo, ORDER_NO_RE, safeNext } from './redirect.ts';

test('사이트 안의 상대 경로만 허용함', () => {
  assert.equal(safeNext('/my/orders?x=1'), '/my/orders?x=1');
  for (const bad of ['https://evil.test', '//evil.test', '/\\evil.test', 'evil', '', null, undefined, '/a\nb']) {
    assert.equal(safeNext(bad), '/my/orders', String(bad));
  }
});

test('주문번호 형식', () => {
  assert.equal(normalizeOrderNo(' 1107-a2b3 '), '1107-A2B3');
  assert.ok(ORDER_NO_RE.test('1107-A2B3'));
  assert.ok(!ORDER_NO_RE.test('ML-1107-A2B3'));
  assert.ok(!ORDER_NO_RE.test('1107-A0B3'));
});
