import { NextResponse } from 'next/server';
import { toCsv } from '@/lib/csv';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const runtime = 'nodejs';

const csv = (name: string, rows: (string | number | null)[][]) =>
  new Response(toCsv(rows), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}.csv"` },
  });

// /api/admin 아래는 proxy.ts의 Basic Auth를 거침
export async function GET(req: Request) {
  const type = new URL(req.url).searchParams.get('type');

  if (type === 'shipping') {
    const { data, error } = await supabaseAdmin
      .from('orders')
      .select('order_no, customer_name, phone, zipcode, address, order_lines(label, qty)')
      .eq('status', 'paid')
      .eq('fulfillment', 'delivery')
      .order('created_at');
    if (error) return NextResponse.json({ error: 'server_error' }, { status: 500 });
    return csv('shipping', [
      ['주문번호', '받는 분', '휴대폰', '우편번호', '주소', '구성'],
      ...data.map((o) => [o.order_no, o.customer_name, o.phone, o.zipcode, o.address,
        o.order_lines.map((l) => `${l.label} ${l.qty}개`).join(' / ')]),
    ]);
  }

  if (type === 'pickup') {
    const { data, error } = await supabaseAdmin
      .from('orders')
      .select('order_no, customer_name, phone, order_lines(label, qty)')
      .eq('status', 'paid')
      .eq('fulfillment', 'pickup')
      .order('customer_name');
    if (error) return NextResponse.json({ error: 'server_error' }, { status: 500 });
    return csv('pickup', [
      ['주문번호', '이름', '휴대폰', '구성'],
      ...data.map((o) => [o.order_no, o.customer_name, o.phone, o.order_lines.map((l) => `${l.label} ${l.qty}개`).join(' / ')]),
    ]);
  }

  // 기본: 마플 발주용 옵션별 수량
  const { data, error } = await supabaseAdmin
    .from('orders')
    .select('order_lines(order_items(qty, variants(option_label, products(name))))')
    .eq('status', 'paid');
  if (error) return NextResponse.json({ error: 'server_error' }, { status: 500 });

  type Row = { order_lines: { order_items: { qty: number; variants: { option_label: string; products: { name: string } | null } | null }[] }[] };
  const totals = new Map<string, { name: string; option: string; qty: number }>();
  for (const order of data as unknown as Row[]) {
    for (const line of order.order_lines) {
      for (const item of line.order_items) {
        const name = item.variants?.products?.name ?? '';
        const option = item.variants?.option_label ?? '';
        const key = `${name}\0${option}`;
        const t = totals.get(key) ?? { name, option, qty: 0 };
        t.qty += item.qty;
        totals.set(key, t);
      }
    }
  }
  return csv('items', [
    ['상품', '옵션', '수량'],
    ...[...totals.values()].sort((a, b) => a.name.localeCompare(b.name) || a.option.localeCompare(b.option)).map((t) => [t.name, t.option, t.qty]),
  ]);
}
