// 로그인 뒤 돌아갈 경로. 외부 사이트로 보내지 않도록 사이트 안의 상대 경로만 허용함
export function safeNext(next: string | null | undefined, fallback = '/my/orders'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\') || /[\r\n\t]/.test(next)) return fallback;
  return next;
}

// 주문번호는 대소문자와 공백을 정리해 비교함
export function normalizeOrderNo(raw: string): string {
  return raw.trim().toUpperCase();
}
export const ORDER_NO_RE = /^\d{4}-[A-Z2-9]{4}$/;
