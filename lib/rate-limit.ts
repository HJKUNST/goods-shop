import 'server-only';
import { createHash } from 'node:crypto';
import { supabaseAdmin } from './supabase-admin';

// CF-Connecting-IP는 Cloudflare가 넣는 값이라 클라이언트가 위조할 수 없음. IP 원문은 저장하지 않음
export function clientKey(scope: string, req: Request): string {
  const ip = req.headers.get('cf-connecting-ip') ?? 'unknown';
  return `${scope}:${createHash('sha256').update(ip).digest('hex')}`;
}

// 한도 안이면 true. DB 오류면 false: 이 경우 주문과 조회도 어차피 실패하고, 문자는 보내지 않는 쪽이 안전함
export async function hitLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await supabaseAdmin.rpc('hit_rate_limit', { p_key: key, p_limit: limit, p_window_seconds: windowSeconds });
  if (error) {
    console.error('[rate-limit] failed', error);
    return false;
  }
  return data === true;
}
