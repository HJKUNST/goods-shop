import { NextResponse } from 'next/server';
import { bearerOk } from '@/lib/auth';
import { ingestDepositText } from '@/lib/ingest';

export const runtime = 'nodejs';

const MAX_BODY = 2000;

// 문자 본문을 text/plain 또는 {"text": "..."}로 받음. HMAC 가능 여부는 BE-1 결과로 정하며 그전까지 Bearer를 씀
export async function POST(req: Request) {
  if (!(await bearerOk(req, process.env.DEPOSIT_WEBHOOK_TOKEN))) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const body = await req.text();
  if (body.length > MAX_BODY) return NextResponse.json({ error: 'too_large' }, { status: 413 });

  let raw = body;
  if (req.headers.get('content-type')?.includes('json')) {
    try {
      const text = (JSON.parse(body) as { text?: unknown }).text;
      raw = typeof text === 'string' ? text : '';
    } catch {
      raw = '';
    }
  }
  raw = raw.trim();
  if (!raw) return NextResponse.json({ error: 'empty' }, { status: 400 });

  try {
    return NextResponse.json({ result: (await ingestDepositText(raw)).result });
  } catch (err) {
    // 500이면 포워더가 다시 보낼 수 있음. 저장과 매칭은 재전송해도 안전함
    console.error('[ingest] failed', err);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
