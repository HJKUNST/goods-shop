// 장바구니 내용을 서버 가격으로 계산함. 클라이언트 금액은 받지 않음.
export type CartLine =
  | { type: 'product'; variantId: string; qty: number }
  | { type: 'bundle'; bundleCode: string; qty: number; variantIds: string[] };

export type CatalogVariant = {
  id: string;
  productId: string;
  productName: string;
  optionLabel: string;
  price: number;
  active: boolean;
};
export type CatalogBundle = {
  id: string;
  code: string;
  label: string;
  price: number;
  active: boolean;
  slotProductIds: string[];
};
export type PricedLine = {
  bundle_id: string | null;
  label: string;
  qty: number;
  unit_price: number;
  items: { variant_id: string; qty: number }[];
};
export type PriceResult =
  | { ok: true; lines: PricedLine[]; subtotal: number }
  | { ok: false; error: 'unavailable_variant' | 'unavailable_bundle' | 'invalid_bundle_slots' };

export function priceCart(
  cart: CartLine[],
  variants: Map<string, CatalogVariant>,
  bundles: Map<string, CatalogBundle>,
): PriceResult {
  const lines: PricedLine[] = [];
  const productLines = new Map<string, PricedLine>();

  for (const line of cart) {
    if (line.type === 'product') {
      const v = variants.get(line.variantId);
      if (!v?.active) return { ok: false, error: 'unavailable_variant' };
      const existing = productLines.get(v.id);
      if (existing) {
        existing.qty += line.qty;
        existing.items[0].qty += line.qty;
        continue;
      }
      const priced: PricedLine = {
        bundle_id: null,
        label: [v.productName, v.optionLabel].filter(Boolean).join(' '),
        qty: line.qty,
        unit_price: v.price,
        items: [{ variant_id: v.id, qty: line.qty }],
      };
      productLines.set(v.id, priced);
      lines.push(priced);
    } else {
      const b = bundles.get(line.bundleCode);
      if (!b?.active) return { ok: false, error: 'unavailable_bundle' };
      // 슬롯마다 정확히 한 옵션이어야 함
      const remaining = new Set(b.slotProductIds);
      if (line.variantIds.length !== remaining.size) return { ok: false, error: 'invalid_bundle_slots' };
      for (const id of line.variantIds) {
        const v = variants.get(id);
        if (!v?.active) return { ok: false, error: 'unavailable_variant' };
        if (!remaining.delete(v.productId)) return { ok: false, error: 'invalid_bundle_slots' };
      }
      lines.push({
        bundle_id: b.id,
        label: b.label,
        qty: line.qty,
        unit_price: b.price,
        items: line.variantIds.map((id) => ({ variant_id: id, qty: line.qty })),
      });
    }
  }

  return { ok: true, lines, subtotal: lines.reduce((sum, l) => sum + l.qty * l.unit_price, 0) };
}
