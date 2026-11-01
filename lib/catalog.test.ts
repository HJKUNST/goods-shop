import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUNDLES, discount, product } from './catalog.ts';

test('묶음의 낱개 합계가 구성품 가격의 합과 같음', () => {
  for (const b of BUNDLES) for (const o of b.options) {
    assert.equal(o.slots.reduce((s, x) => s + product(x)!.price, 0), o.total, b.code);
  }
});

test('할인율은 04 문서 값과 같음', () => {
  const r = BUNDLES.flatMap((b) => b.options.map((o) => discount(o)));
  assert.deepEqual(r, ['5.9%', '4.3%', '2.0%', '1.8%', '3.5%', '3.1%', '1.8%']);
});
