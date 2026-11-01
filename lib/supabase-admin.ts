import 'server-only';
import { createClient } from '@supabase/supabase-js';

// service role 키는 서버에서만 사용함. NEXT_PUBLIC_ 접두사를 붙이지 않음.
function create() {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 환경변수가 없습니다.');
  }
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

type Client = ReturnType<typeof create>;
let client: Client | undefined;

// 시연 단계는 DB 없이 빌드하고 배포하므로 처음 쓸 때 만듦
export const supabaseAdmin = new Proxy({} as Client, {
  get(_, prop) {
    client ??= create();
    const value = Reflect.get(client, prop);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});
