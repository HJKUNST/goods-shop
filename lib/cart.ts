import { bundle, product, SIZES, STICKER_SLUGS } from './catalog.ts';

// 장바구니는 브라우저에 저장함. 금액 표시는 카탈로그에서 다시 계산하고 주문 금액은 서버가 정함
export type CartItem =
  | { kind: 'product'; slug: string; size: string; qty: number }
  | { kind: 'bundle'; code: string; option: number; sizes: Record<string, string>; qty: number };

export const MAX_QTY = 20;
export const MAX_LINES = 20;

const validSize = (slug: string, size: unknown) => {
  const p = product(slug);
  return !!p && (p.sized ? SIZES.includes(String(size)) : size === '');
};

export const itemKey = (i: CartItem) =>
  i.kind === 'product' ? `p:${i.slug}:${i.size}` : `b:${i.code}:${i.option}:${JSON.stringify(Object.entries(i.sizes).sort())}`;

export function addItem(items: CartItem[], item: CartItem): CartItem[] {
  const key = itemKey(item);
  const found = items.find((i) => itemKey(i) === key);
  if (found) return items.map((i) => (i === found ? { ...i, qty: Math.min(MAX_QTY, i.qty + item.qty) } : i));
  return items.length >= MAX_LINES ? items : [...items, item];
}

export const setQty = (items: CartItem[], key: string, qty: number): CartItem[] =>
  items.map((i) => (itemKey(i) === key ? { ...i, qty: Math.max(1, Math.min(MAX_QTY, qty)) } : i));

export const removeItem = (items: CartItem[], key: string): CartItem[] => items.filter((i) => itemKey(i) !== key);

export function linePrice(i: CartItem): number {
  const unit = i.kind === 'product' ? product(i.slug)!.price : bundle(i.code)!.options[i.option].price;
  return unit * i.qty;
}
export const subtotal = (items: CartItem[]) => items.reduce((s, i) => s + linePrice(i), 0);
export const count = (items: CartItem[]) => items.reduce((s, i) => s + i.qty, 0);

export function lineTitle(i: CartItem): string {
  if (i.kind === 'product') return product(i.slug)!.name;
  const b = bundle(i.code)!;
  return `${b.name} ${b.nameKo}`;
}

export function lineDetails(i: CartItem): string[] {
  if (i.kind === 'product') return i.size ? [`사이즈 ${i.size}`] : [];
  return bundle(i.code)!.options[i.option].slots.map((s) => {
    const size = i.sizes[s];
    return size ? `${product(s)!.name} 사이즈 ${size}` : product(s)!.name;
  });
}

export const lineHref = (i: CartItem) => (i.kind === 'product' ? `/products/${i.slug}` : `/bundles/${i.code}`);

export function isStickersOnly(items: CartItem[]): boolean {
  return items.length > 0 && items.every((i) =>
    i.kind === 'product' ? STICKER_SLUGS.includes(i.slug) : bundle(i.code)!.options[i.option].slots.every((s) => STICKER_SLUGS.includes(s)));
}

// 브라우저 저장값은 믿지 않고 카탈로그에 맞는 줄만 남김
export function sanitize(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const out: CartItem[] = [];
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue;
    const x = r as Record<string, unknown>;
    const qty = Number(x.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) continue;
    if (x.kind === 'product' && typeof x.slug === 'string' && validSize(x.slug, x.size)) {
      out.push({ kind: 'product', slug: x.slug, size: String(x.size), qty });
    } else if (x.kind === 'bundle' && typeof x.code === 'string' && Number.isInteger(x.option) && x.sizes && typeof x.sizes === 'object') {
      const option = bundle(x.code)?.options[x.option as number];
      const sizes = x.sizes as Record<string, unknown>;
      if (option && Object.keys(sizes).length === option.slots.length && option.slots.every((s) => validSize(s, sizes[s] ?? null))) {
        out.push({ kind: 'bundle', code: x.code, option: x.option as number, sizes: sizes as Record<string, string>, qty });
      }
    }
  }
  return out.slice(0, MAX_LINES);
}

export function toApiLines(items: CartItem[]) {
  return items.map((i) =>
    i.kind === 'product'
      ? { type: 'product' as const, slug: i.slug, option: i.size, qty: i.qty }
      : { type: 'bundle' as const, bundleCode: bundle(i.code)!.options[i.option].dbCode, qty: i.qty, options: i.sizes });
}
