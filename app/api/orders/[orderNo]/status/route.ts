import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { effectiveStatus, type OrderStatus } from '@/lib/order';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// 입금 안내 화면이 10초마다 호출합니다. 토큰이 맞을 때만 상태를 돌려줍니다.
export async function GET(
  req: Request,
  { params }: { params: Promise<{ orderNo: string }> },
) {
  const { orderNo } = await params;
  const token = new URL(req.url).searchParams.get('t');
  if (!token) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const { data, error } = await supabaseAdmin
    .from('orders')
    .select('status, expires_at, paid_at')
    .eq('order_no', orderNo)
    .eq('view_token', token)
    .maybeSingle();

  if (error) {
    console.error('[orders/status] lookup failed', error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  return NextResponse.json(
    {
      status: effectiveStatus(data.status as OrderStatus, data.expires_at),
      paidAt: data.paid_at,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
