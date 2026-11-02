import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getShopConfig, isSaleClosed, PAYMENT_WINDOW_HOURS, SHIPPING_FEE } from '@/lib/config';
import { ORDER_MAIL_COLUMNS, sendOrderReceived } from '@/lib/mail';
import { makeOrderNo, makeViewToken, normalizeName, pickUniqueDiscount } from '@/lib/order';
import { priceCart, variantKey, type CatalogBundle, type CatalogVariant } from '@/lib/pricing';
import { clientKey, hitLimit } from '@/lib/rate-limit';
import { currentUserId } from '@/lib/supabase-auth';

export const runtime = 'nodejs';

const MAX_ATTEMPTS = 10;
// 11/7 현장은 같은 와이파이의 IP 하나로 몰릴 수 있어 넉넉히 둠. 문자 비용은 lib/mail.ts의 하루 상한이 막음
const ORDERS_PER_IP = 60;
const ORDERS_WINDOW_SECONDS = 600;

const Qty = z.number().int().min(1).max(20);
const Line = z.discriminatedUnion('type', [
  z.object({ type: z.literal('product'), slug: z.string().max(60), option: z.string().max(20), qty: Qty }),
  z.object({ type: z.literal('bundle'), bundleCode: z.string().max(40), qty: Qty, options: z.record(z.string().max(60), z.string().max(20)) }),
]);

const Common = z.object({
  lines: z.array(Line).min(1).max(20),
  customerName: z.string().trim().min(1).max(30),
  phone: z.string().trim().regex(/^01[016789]-?\d{3,4}-?\d{4}$/, '휴대폰 번호 형식이 올바르지 않습니다.'),
  email: z.email().max(120),
  // 필수 동의: 이용약관, 개인정보 수집·이용, 예약판매 공급시기
  agreeTerms: z.literal(true),
  agreePrivacy: z.literal(true),
  agreePreorder: z.literal(true),
});
const OrderInput = z.discriminatedUnion('fulfillment', [
  Common.extend({
    fulfillment: z.literal('delivery'),
    zipcode: z.string().trim().regex(/^\d{5}$/, '우편번호는 5자리입니다.'),
    address: z.string().trim().min(5).max(200),
  }),
  Common.extend({ fulfillment: z.literal('pickup') }),
]);

async function loadCatalog() {
  const [variants, bundles] = await Promise.all([
    supabaseAdmin.from('variants').select('id, option_label, price, active, products(slug, name, active)'),
    supabaseAdmin.from('bundles').select('id, code, name, name_ko, price, active, bundle_slots(products(slug))'),
  ]);
  if (variants.error) throw variants.error;
  if (bundles.error) throw bundles.error;

  type VariantRow = { id: string; option_label: string; price: number; active: boolean; products: { slug: string; name: string; active: boolean } | null };
  type BundleRow = { id: string; code: string; name: string; name_ko: string; price: number; active: boolean; bundle_slots: { products: { slug: string } | null }[] };

  return {
    variants: new Map<string, CatalogVariant>((variants.data as unknown as VariantRow[]).map((v) => [variantKey(v.products?.slug ?? '', v.option_label), {
      id: v.id,
      slug: v.products?.slug ?? '',
      productName: v.products?.name ?? '',
      optionLabel: v.option_label,
      price: v.price,
      active: v.active && v.products?.active === true,
    }])),
    bundles: new Map<string, CatalogBundle>((bundles.data as unknown as BundleRow[]).map((b) => [b.code, {
      id: b.id,
      code: b.code,
      label: `${b.name} ${b.name_ko}`,
      price: b.price,
      active: b.active,
      slotSlugs: b.bundle_slots.map((s) => s.products?.slug ?? ''),
    }])),
  };
}

export async function POST(req: Request) {
  if (isSaleClosed()) return NextResponse.json({ error: 'sale_closed' }, { status: 403 });

  // 계좌나 발송일 없이 주문을 받으면 고객이 입금 안내를 볼 수 없으므로 주문 전에 막음
  try {
    getShopConfig();
  } catch (err) {
    console.error('[orders] shop config missing', err);
    return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  const parsed = OrderInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'invalid_input', fields: z.flattenError(parsed.error).fieldErrors },
      { status: 400 },
    );
  }
  const input = parsed.data;

  if (!(await hitLimit(clientKey('order', req), ORDERS_PER_IP, ORDERS_WINDOW_SECONDS))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  let catalog;
  try {
    catalog = await loadCatalog();
  } catch (err) {
    console.error('[orders] catalog lookup failed', err);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }

  // 가격은 클라이언트 값을 믿지 않고 DB에서만 가져옴
  const priced = priceCart(input.lines, catalog.variants, catalog.bundles);
  if (!priced.ok) return NextResponse.json({ error: priced.error }, { status: 409 });

  // 로그인했으면 주문을 계정에 연결함. 클라이언트 값이 아니라 검증된 토큰에서만 읽음
  const userId = await currentUserId();
  const shippingFee = input.fulfillment === 'pickup' ? 0 : SHIPPING_FEE;
  const base = priced.subtotal + shippingFee;
  const expiresAt = new Date(Date.now() + PAYMENT_WINDOW_HOURS * 60 * 60 * 1000);

  // 금액이 겹치면(대기 주문 또는 96시간 격리) 23505가 오므로 다른 할인액으로 재시도함
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const discount = pickUniqueDiscount();
    const orderNo = makeOrderNo();
    const viewToken = makeViewToken();

    const { data: orderId, error } = await supabaseAdmin.rpc('create_order', {
      p_order: {
        user_id: userId,
        order_no: orderNo,
        view_token: viewToken,
        customer_name: input.customerName,
        name_normalized: normalizeName(input.customerName),
        phone: input.phone.replace(/-/g, ''),
        email: input.email,
        fulfillment: input.fulfillment,
        address: input.fulfillment === 'delivery' ? input.address : null,
        zipcode: input.fulfillment === 'delivery' ? input.zipcode : null,
        subtotal: priced.subtotal,
        shipping_fee: shippingFee,
        unique_discount: discount,
        amount_due: base - discount,
        expires_at: expiresAt.toISOString(),
      },
      p_lines: priced.lines,
    });

    if (!error) {
      const { data: order } = await supabaseAdmin.from('orders').select(ORDER_MAIL_COLUMNS).eq('id', orderId).single();
      if (order) await sendOrderReceived(order);
      return NextResponse.json({ orderNo, url: `/orders/${orderNo}?t=${viewToken}` }, { status: 201 });
    }

    if (error.code === '23505') continue;
    if (error.code === 'GS001') return NextResponse.json({ error: 'too_many_pending' }, { status: 429 });

    console.error('[orders] create_order failed', error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }

  // ponytail: 기본 금액 하나당 96시간에 99건이 한계. 넘으면 다시 시도 안내. 실제로 닿으면 할인 범위를 넓힘
  return NextResponse.json({ error: 'busy_try_again' }, { status: 503 });
}
