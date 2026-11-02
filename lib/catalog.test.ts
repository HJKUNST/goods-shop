import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BUNDLES, discount, PRODUCTS, product } from './catalog.ts';

test('묶음의 낱개 합계가 구성품 가격의 합과 같음', () => {
  for (const b of BUNDLES) for (const o of b.options) {
    assert.equal(o.slots.reduce((s, x) => s + product(x)!.price, 0), o.total, b.code);
  }
});

test('할인율은 04 문서 값과 같음', () => {
  const r = BUNDLES.flatMap((b) => b.options.map((o) => discount(o)));
  assert.deepEqual(r, ['5.9%', '4.3%', '2.0%', '1.8%', '3.5%', '3.1%', '1.8%']);
});

test('화면 가격과 묶음 구성이 seed.sql과 같음', () => {
  const seed = readFileSync(new URL('../supabase/seed.sql', import.meta.url), 'utf8');
  for (const p of PRODUCTS) assert.ok(seed.includes(`('${p.slug}', ${p.price}, ${p.sized})`), p.slug);
  for (const b of BUNDLES) for (const o of b.options) {
    assert.ok(seed.includes(`('${o.dbCode}',`) && new RegExp(`\\('${o.dbCode}', '[^']*', '[^']*', ${o.price}\\)`).test(seed), o.dbCode);
    for (const s of o.slots) assert.ok(seed.includes(`('${o.dbCode}', '${s}')`), `${o.dbCode} ${s}`);
    assert.equal([...seed.matchAll(new RegExp(`\\('${o.dbCode}', '[a-z-]+'\\)`, 'g'))].length, o.slots.length, o.dbCode);
  }
});
