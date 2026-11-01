import { NextResponse } from 'next/server';
import { safeNext } from '@/lib/redirect';
import { createAuthClient, isAuthConfigured } from '@/lib/supabase-auth';

// 카카오 로그인 후 돌아오는 곳. 돌아갈 주소는 요청 헤더가 아니라 SITE_URL로 만듦
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const site = process.env.SITE_URL ?? new URL(req.url).origin;
  const code = params.get('code');

  if (code && isAuthConfigured()) {
    const client = await createAuthClient();
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${site}${safeNext(params.get('next'))}`);
    console.error('[auth/callback] exchange failed', error.message);
  }
  return NextResponse.redirect(`${site}/login?error=1`);
}
