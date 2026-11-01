// Middleware와 Worker 양쪽에서 돌도록 Web Crypto를 씀.
// 길이가 달라도 같은 시간에 비교하도록 해시를 비교함. 비밀값이 설정되지 않으면 항상 거부함.
export async function secretEquals(given: string, secret: string | undefined): Promise<boolean> {
  if (!secret) return false;
  const hash = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [a, b] = await Promise.all([hash(given), hash(secret)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export function bearerOk(req: Request, secret: string | undefined): Promise<boolean> {
  return secretEquals(req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '', secret);
}
