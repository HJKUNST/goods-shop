import { NextResponse } from 'next/server';
import { bearerOk } from '@/lib/auth';
import { ORDER_MAIL_COLUMNS, sendExpired } from '@/lib/mail';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const runtime = 'nodejs';

// Cron Trigger가 10분마다 실행함 (INF-3)
export async function POST(req: Request) {
  if (!(await bearerOk(req, process.env.CRON_SECRET))) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const { data, error } = await supabaseAdmin
    .from('orders')
    .update({ status: 'expired' })
    .eq('status', 'pending')
    .lt('expires_at', new Date().toISOString())
    .select(ORDER_MAIL_COLUMNS);

  if (error) {
    console.error('[cron/expire] failed', error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }

  await Promise.all(data.map(sendExpired));
  return NextResponse.json({ expired: data.length });
}
