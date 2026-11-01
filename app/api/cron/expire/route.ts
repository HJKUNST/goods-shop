import { NextResponse } from 'next/server';
import { bearerOk } from '@/lib/auth';
import { ORDER_MAIL_COLUMNS, sendExpired } from '@/lib/mail';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const runtime = 'nodejs';

// pg_cron + pg_net이 10분마다 호출함
export async function POST(req: Request) {
  if (!bearerOk(req, process.env.CRON_SECRET)) {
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
