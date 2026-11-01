import { randomBytes, randomInt } from 'node:crypto';

export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'needs_review'
  | 'expired'
  | 'cancelled'
  | 'refunded';

/**
 * 주문자명과 입금자명을 같은 규칙으로 정규화합니다.
 * NFC → 소문자 → 문자·숫자 외 제거 → 끝의 "님" 제거
 */
export function normalizeName(raw: string): string {
  return raw
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
    .replace(/님$/u, '');
}

/** 주문 확인용 고유 할인액: 10원 단위 10~990원 */
export function pickUniqueDiscount(): number {
  return randomInt(1, 100) * 10;
}

const ORDER_NO_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 헷갈리는 0/O, 1/I 제외

/** 예: 1106-7K3Q (KST 기준 월일) */
export function makeOrderNo(now = new Date()): string {
  const mmdd = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: '2-digit',
    day: '2-digit',
  })
    .formatToParts(now)
    .filter((p) => p.type === 'month' || p.type === 'day')
    .map((p) => p.value)
    .join('');

  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += ORDER_NO_ALPHABET[randomInt(0, ORDER_NO_ALPHABET.length)];
  }
  return `${mmdd}-${suffix}`;
}

/** 입금 안내 페이지 접근 토큰 (추측 불가) */
export function makeViewToken(): string {
  return randomBytes(24).toString('base64url');
}

/** 크론이 아직 돌지 않았어도 기한이 지난 대기 주문은 만료로 취급합니다. */
export function effectiveStatus(status: OrderStatus, expiresAt: string): OrderStatus {
  if (status === 'pending' && new Date(expiresAt).getTime() < Date.now()) {
    return 'expired';
  }
  return status;
}
