'use server';

import { redirect } from 'next/navigation';
import { safeNext } from '@/lib/redirect';
import { createAuthClient, isAuthConfigured } from '@/lib/supabase-auth';

export async function signInWithKakao(form: FormData) {
  if (!isAuthConfigured()) redirect('/login');
  const next = safeNext(String(form.get('next') ?? ''));
  const client = await createAuthClient();
  const { data, error } = await client.auth.signInWithOAuth({
    provider: 'kakao',
    options: {
      redirectTo: `${process.env.SITE_URL}/auth/callback?next=${encodeURIComponent(next)}`,
      // 이메일은 비즈 앱에서만 받을 수 있고 주문서에서 따로 받으므로 요청하지 않음
      scopes: 'profile_nickname',
    },
  });
  if (error || !data.url) {
    console.error('[login] kakao start failed', error);
    redirect('/login?error=1');
  }
  redirect(data.url);
}

export async function signOut() {
  if (isAuthConfigured()) await (await createAuthClient()).auth.signOut();
  redirect('/');
}
