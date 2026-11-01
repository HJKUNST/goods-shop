import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addItem, count, isStickersOnly, itemKey, MAX_QTY, removeItem, sanitize, setQty, subtotal, toApiLines, type CartItem } from './cart.ts';

const tee: CartItem = { kind: 'product', slug: 'geonmyeongwon-tee', size: 'M', qty: 1 };
const sticker: CartItem = { kind: 'product', slug: 'geonmyeongwon-sticker', size: '', qty: 2 };
const major: CartItem = { kind: 'bundle', code: 'major', option: 1, sizes: { 'geonmyeongwon-tee': 'M', 'new-world-jacket': 'L', 'geonmyeongwon-sticker': '' }, qty: 1 };

test('같은 줄은 합치고 수량 상한을 넘지 않음', () => {
  let c = addItem([], tee);
  c = addItem(c, tee);
  assert.equal(c.length, 1);
  assert.equal(c[0].qty, 2);
  assert.equal(addItem(c, { ...tee, size: 'L' }).length, 2);
  assert.equal(setQty(c, itemKey(tee), 999)[0].qty, MAX_QTY);
  assert.equal(setQty(c, itemKey(tee), 0)[0].qty, 1);
  assert.equal(removeItem(c, itemKey(tee)).length, 0);
});

test('금액은 카탈로그로 계산하고 재킷 변경 묶음가를 씀', () => {
  assert.equal(subtotal([tee, sticker]), 30000);
  assert.equal(subtotal([major]), 83000);
  assert.equal(count([tee, sticker]), 3);
});

test('저장값이 망가졌거나 카탈로그와 다르면 버림', () => {
  assert.deepEqual(sanitize('x'), []);
  assert.deepEqual(sanitize([tee, sticker, major]), [tee, sticker, major]);
  assert.deepEqual(sanitize([{ ...tee, size: 'XXL' }, { ...tee, slug: 'none' }, { ...tee, qty: 0 }, { ...tee, qty: 1.5 }, null]), []);
  assert.deepEqual(sanitize([{ ...sticker, size: 'M' }]), []);
  assert.deepEqual(sanitize([{ ...major, sizes: { 'geonmyeongwon-tee': 'M' } }, { ...major, option: 9 }, { ...major, code: 'none' }]), []);
  assert.deepEqual(sanitize([{ ...major, price: 1, sizes: { ...major.sizes } }]).length, 1);
});

test('스티커만 있는 주문을 구분함', () => {
  assert.equal(isStickersOnly([sticker]), true);
  assert.equal(isStickersOnly([{ kind: 'bundle', code: 'audit', option: 0, sizes: {}, qty: 1 }]), true);
  assert.equal(isStickersOnly([sticker, tee]), false);
  assert.equal(isStickersOnly([]), false);
});

test('API 형식은 DB 묶음 코드와 슬롯 옵션을 씀', () => {
  assert.deepEqual(toApiLines([tee, major]), [
    { type: 'product', slug: 'geonmyeongwon-tee', option: 'M', qty: 1 },
    { type: 'bundle', bundleCode: 'MAJOR_JACKET', qty: 1, options: major.kind === 'bundle' ? major.sizes : {} },
  ]);
});
