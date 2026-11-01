import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getShopConfig } from '@/lib/config';
import { effectiveStatus, type OrderStatus } from '@/lib/order';
import Footer from '@/components/Footer';
import Header from '@/components/Header';
import DepositGuide, { type GuideOrder } from './DepositGuide';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: '입금 안내',
  robots: { index: false, follow: false },
};

type Row = {
  order_no: string;
  customer_name: string;
  subtotal: number;
  shipping_fee: number;
  unique_discount: number;
  amount_due: number;
  status: OrderStatus;
  expires_at: string;
  wants_escrow: boolean;
  fulfillment: string;
  order_lines: {
    label: string;
    qty: number;
    unit_price: number;
    bundle_id: string | null;
    order_items: {
      variants: { option_label: string; products: { name: string } | null } | null;
    }[];
  }[];
};

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNo: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const { orderNo } = await params;
  const { t } = await searchParams;
  if (!t) notFound();

  const { data } = await supabaseAdmin
    .from('orders')
    .select(
      'order_no, customer_name, subtotal, shipping_fee, unique_discount, amount_due, status, expires_at, wants_escrow, fulfillment, order_lines(label, qty, unit_price, bundle_id, order_items(variants(option_label, products(name))))',
    )
    .eq('order_no', orderNo)
    .eq('view_token', t)
    .maybeSingle();

  if (!data) notFound();
  const row = data as unknown as Row;

  const order: GuideOrder = {
    orderNo: row.order_no,
    customerName: row.customer_name,
    subtotal: row.subtotal,
    shippingFee: row.shipping_fee,
    uniqueDiscount: row.unique_discount,
    amountDue: row.amount_due,
    status: effectiveStatus(row.status, row.expires_at),
    expiresAt: row.expires_at,
    wantsEscrow: row.wants_escrow,
    fulfillment: row.fulfillment,
    items: row.order_lines.map((l) => ({
      name: l.label,
      // 묶음은 구성품과 사이즈를 함께 보여 줌. 단품은 label에 옵션이 들어 있음
      option: l.bundle_id
        ? l.order_items
            .map((i) => [i.variants?.products?.name, i.variants?.option_label].filter(Boolean).join(' '))
            .join(', ')
        : '',
      qty: l.qty,
      lineTotal: l.qty * l.unit_price,
    })),
  };

  return (
    <>
      <Header />
      <DepositGuide order={order} config={getShopConfig()} token={t} />
      <Footer />
    </>
  );
}
