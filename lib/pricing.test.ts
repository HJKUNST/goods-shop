import assert from 'node:assert/strict';
import { test } from 'node:test';
import { priceCart, type CatalogBundle, type CatalogVariant } from './pricing.ts';

const v = (id: string, productId: string, price: number, active = true): CatalogVariant => ({
  id, productId, productName: productId.toUpperCase(), optionLabel: id.includes('-') ? id.split('-')[1] : '', price, active,
});
const variants = new Map(
  [v('tee-M', 'tee', 25000), v('tee-L', 'tee', 25000), v('wb-L', 'wb', 47000), v('st', 'st', 3000), v('old', 'old', 1000, false)].map((x) => [x.id, x]),
);
const bundle: CatalogBundle = { id: 'b1', code: 'MAJOR', label: 'MAJOR 전공', price: 73000, active: true, slotProductIds: ['tee', 'wb', 'st'] };
const bundles = new Map([['MAJOR', bundle], ['OFF', { ...bundle, code: 'OFF', active: false }]]);

test('단품 금액을 서버 가격으로 계산하고 같은 옵션은 합침', () => {
  const r = priceCart([
    { type: 'product', variantId: 'st', qty: 1 },
    { type: 'product', variantId: 'st', qty: 2 },
    { type: 'product', variantId: 'tee-M', qty: 1 },
  ], variants, bundles);
  assert.ok(r.ok);
  assert.equal(r.subtotal, 34000);
  assert.equal(r.lines.length, 2);
  assert.deepEqual(r.lines[0].items, [{ variant_id: 'st', qty: 3 }]);
  assert.equal(r.lines[1].label, 'TEE M');
});

test('묶음은 묶음가로 계산하고 실물은 슬롯별로 기록함', () => {
  const r = priceCart([{ type: 'bundle', bundleCode: 'MAJOR', qty: 2, variantIds: ['tee-L', 'wb-L', 'st'] }], variants, bundles);
  assert.ok(r.ok);
  assert.equal(r.subtotal, 146000);
  assert.deepEqual(r.lines[0].items.map((i) => i.qty), [2, 2, 2]);
});

test('묶음 슬롯이 빠지거나 중복되거나 구성 밖이면 거부함', () => {
  const bad = (variantIds: string[]) => priceCart([{ type: 'bundle', bundleCode: 'MAJOR', qty: 1, variantIds }], variants, bundles);
  assert.deepEqual(bad(['tee-L', 'wb-L']), { ok: false, error: 'invalid_bundle_slots' });
  assert.deepEqual(bad(['tee-L', 'tee-M', 'st']), { ok: false, error: 'invalid_bundle_slots' });
  assert.deepEqual(bad(['tee-L', 'wb-L', 'old']), { ok: false, error: 'unavailable_variant' });
});

test('판매 중이 아니거나 없는 품목은 거부함', () => {
  assert.deepEqual(priceCart([{ type: 'product', variantId: 'old', qty: 1 }], variants, bundles), { ok: false, error: 'unavailable_variant' });
  assert.deepEqual(priceCart([{ type: 'product', variantId: 'none', qty: 1 }], variants, bundles), { ok: false, error: 'unavailable_variant' });
  assert.deepEqual(priceCart([{ type: 'bundle', bundleCode: 'OFF', qty: 1, variantIds: [] }], variants, bundles), { ok: false, error: 'unavailable_bundle' });
});
