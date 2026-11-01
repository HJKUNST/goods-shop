import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

// 로그인 전용 클라이언트. 키는 서버에서만 쓰며 주문 데이터는 service role로 user_id를 걸어 읽음
export const isAuthConfigured = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY);

export async function createAuthClient() {
  const store = await cookies();
  return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // 서버 컴포넌트에서는 쿠키를 쓸 수 없음. 갱신은 middleware가 맡음
        }
      },
    },
  });
}

// 토큰 서명을 검증한 사용자 id. 로그인하지 않았거나 인증 서버 오류면 null이며 비회원으로 처리함
export async function currentUserId(): Promise<string | null> {
  if (!isAuthConfigured()) return null;
  try {
    const client = await createAuthClient();
    const { data, error } = await client.auth.getClaims();
    return error ? null : (data?.claims.sub ?? null);
  } catch (err) {
    console.error('[auth] claims failed', err);
    return null;
  }
}
