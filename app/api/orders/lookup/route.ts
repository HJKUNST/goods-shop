import { NextResponse } from 'next/server';
import { z } from 'zod';
import { normalizeOrderNo, ORDER_NO_RE } from '@/lib/redirect';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const runtime = 'nodejs';

const Input = z.object({
  orderNo: z.string().max(20).transform(normalizeOrderNo).pipe(z.string().regex(ORDER_NO_RE)),
  phoneLast4: z.string().regex(/^\d{4}$/),
});

// 없는 주문, 틀린 번호, 잠금을 같은 응답으로 돌려줘 주문번호 존재 여부를 알 수 없게 함
export async function POST(req: Request) {
  const parsed = Input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (!process.env.SUPABASE_URL) return NextResponse.json({ error: 'not_configured' }, { status: 503 });

  const { orderNo, phoneLast4 } = parsed.data;
  const { data: token, error } = await supabaseAdmin.rpc('lookup_order', { p_order_no: orderNo, p_phone_last4: phoneLast4 });
  if (error) {
    console.error('[orders/lookup] failed', error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
  if (!token) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  return NextResponse.json({ url: `/orders/${orderNo}?t=${token}` });
}
