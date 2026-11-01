import assert from 'node:assert/strict';
import { test } from 'node:test';
import { priceCart, variantKey, type CatalogBundle, type CatalogVariant } from './pricing.ts';

const v = (slug: string, option: string, price: number, active = true): CatalogVariant => ({
  id: `${slug}-${option}`, slug, productName: slug.toUpperCase(), optionLabel: option, price, active,
});
const variants = new Map(
  [v('tee', 'M', 25000), v('tee', 'L', 25000), v('wb', 'L', 47000), v('st', '', 2500), v('old', '', 1000, false)].map((x) => [variantKey(x.slug, x.optionLabel), x]),
);
const bundle: CatalogBundle = { id: 'b1', code: 'MAJOR', label: 'MAJOR 전공', price: 73000, active: true, slotSlugs: ['tee', 'wb', 'st'] };
const bundles = new Map([['MAJOR', bundle], ['OFF', { ...bundle, code: 'OFF', active: false }]]);

test('단품 금액을 서버 가격으로 계산하고 같은 옵션은 합침', () => {
  const r = priceCart([
    { type: 'product', slug: 'st', option: '', qty: 1 },
    { type: 'product', slug: 'st', option: '', qty: 2 },
    { type: 'product', slug: 'tee', option: 'M', qty: 1 },
  ], variants, bundles);
  assert.ok(r.ok);
  assert.equal(r.subtotal, 32500);
  assert.equal(r.lines.length, 2);
  assert.deepEqual(r.lines[0].items, [{ variant_id: 'st-', qty: 3 }]);
  assert.equal(r.lines[1].label, 'TEE M');
});

test('묶음은 묶음가로 계산하고 실물은 슬롯별로 기록함', () => {
  const r = priceCart([{ type: 'bundle', bundleCode: 'MAJOR', qty: 2, options: { tee: 'L', wb: 'L', st: '' } }], variants, bundles);
  assert.ok(r.ok);
  assert.equal(r.subtotal, 146000);
  assert.deepEqual(r.lines[0].items.map((i) => i.qty), [2, 2, 2]);
});

test('묶음 슬롯이 빠지거나 구성 밖이거나 옵션이 없으면 거부함', () => {
  const bad = (options: Record<string, string>) => priceCart([{ type: 'bundle', bundleCode: 'MAJOR', qty: 1, options }], variants, bundles);
  assert.deepEqual(bad({ tee: 'L', wb: 'L' }), { ok: false, error: 'invalid_bundle_slots' });
  assert.deepEqual(bad({ tee: 'L', wb: 'L', old: '' }), { ok: false, error: 'invalid_bundle_slots' });
  assert.deepEqual(bad({ tee: 'L', wb: 'L', st: '', old: '' }), { ok: false, error: 'invalid_bundle_slots' });
  assert.deepEqual(bad({ tee: 'XS', wb: 'L', st: '' }), { ok: false, error: 'unavailable_variant' });
});

test('판매 중이 아니거나 없는 품목은 거부함', () => {
  assert.deepEqual(priceCart([{ type: 'product', slug: 'old', option: '', qty: 1 }], variants, bundles), { ok: false, error: 'unavailable_variant' });
  assert.deepEqual(priceCart([{ type: 'product', slug: 'none', option: '', qty: 1 }], variants, bundles), { ok: false, error: 'unavailable_variant' });
  assert.deepEqual(priceCart([{ type: 'bundle', bundleCode: 'OFF', qty: 1, options: {} }], variants, bundles), { ok: false, error: 'unavailable_bundle' });
});
