import 'server-only';
import { createClient } from '@supabase/supabase-js';

// service role 키는 서버에서만 사용합니다. NEXT_PUBLIC_ 접두사를 절대 붙이지 마세요.
const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 환경변수가 없습니다.');
}

export const supabaseAdmin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
