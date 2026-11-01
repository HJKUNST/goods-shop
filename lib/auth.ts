import { createHash, timingSafeEqual } from 'node:crypto';

// 길이가 달라도 같은 시간에 비교하도록 해시를 비교함. 비밀값이 설정되지 않으면 항상 거부함.
export function secretEquals(given: string, secret: string | undefined): boolean {
  if (!secret) return false;
  const h = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(h(given), h(secret));
}

export function bearerOk(req: Request, secret: string | undefined): boolean {
  return secretEquals(req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '', secret);
}
