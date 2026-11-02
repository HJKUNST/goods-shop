import { normalizeName } from './order.ts';

export type ParsedSms =
  | { kind: 'ignore' }
  | { kind: 'failed' }
  | { kind: 'deposit'; amount: number; name: string | null; nameNormalized: string | null; receivedAt: string | null };

// generic은 실제 샘플 없이 만든 임시 형식. 운영은 kb (국민은행 실제 샘플 기준)
// 금액이 틀리면 안 되므로 애매하면 failed로 보내 사람이 확인함. 이름이 틀리면 depositor_mismatch 표시만 붙음.
const AMOUNT_AFTER = /입금\s*:?\s*([\d,]+)\s*원/g;
const AMOUNT_BEFORE = /([\d,]+)\s*원\s*입금/g;
const DATE = /(\d{1,2})[\/.-](\d{1,2})\s+(\d{1,2}):(\d{2})/;
const NOT_A_NAME = /잔액|누적|계좌|\d|[\/:*\[\]]/;

type BankParser = (text: string, now: Date) => ParsedSms;

// 은행이 정해지면 실제 문자 샘플로 함수와 테스트를 추가하고 BANK_SMS_FORMAT에 키를 넣음
const BANK_PARSERS: Record<string, BankParser> = { generic: parseGeneric, kb: parseKb };

// 설정이 잘못되면 입금을 잃지 않도록 failed로 보내 확인 큐에 남김
export function parseDepositSms(raw: string, now = new Date(), format = 'generic'): ParsedSms {
  if (!Object.hasOwn(BANK_PARSERS, format)) return { kind: 'failed' };
  return BANK_PARSERS[format](raw.normalize('NFC'), now);
}

function parseGeneric(text: string, now: Date): ParsedSms {
  // 통장 이름의 입출금은 입금도 출금도 아니고, 잔액은 입금액이 아님
  const body = text.replaceAll('입출금', '').replace(/잔액\s*:?\s*[\d,]+\s*원?/g, '');

  if (body.includes('출금') || !body.includes('입금')) return { kind: 'ignore' };
  if (/취소|정정|실패|오류|반환/.test(body)) return { kind: 'failed' };

  const after = [...body.matchAll(AMOUNT_AFTER)];
  const before = [...body.matchAll(AMOUNT_BEFORE)];
  const found = new Set([...after, ...before].map((m) => m[1].replaceAll(',', '')));
  if (found.size !== 1) return { kind: 'failed' };

  const amount = Number([...found][0]);
  if (!Number.isSafeInteger(amount) || amount <= 0) return { kind: 'failed' };

  const match = after[0] ?? before[0];
  const rest = body.slice(match.index + match[0].length).trim();
  const token = rest.split(/\s+/)[0] ?? '';
  const name = token && !NOT_A_NAME.test(token) ? token : null;

  return {
    kind: 'deposit',
    amount,
    name,
    nameNormalized: name ? normalizeName(name) : null,
    receivedAt: parseKstDate(body, now),
  };
}

// 국민은행 문자 (2026-11-02 실제 샘플): [KB]날짜 시각 / 계좌 / 이름 / 거래 종류 / 금액 / 잔액, 한 줄에 하나씩
function parseKb(text: string, now: Date): ParsedSms {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && l !== '[Web발신]');
  const kind = lines[3] ?? '';
  if (!lines[0]?.startsWith('[KB]')) return text.includes('입금') && !text.includes('출금') ? { kind: 'failed' } : { kind: 'ignore' };
  if (kind.includes('출금') || !kind.includes('입금')) return { kind: 'ignore' };
  if (/취소|정정|실패|오류|반환/.test(kind) || !/^[\d,]+$/.test(lines[4] ?? '')) return { kind: 'failed' };

  const amount = Number(lines[4].replaceAll(',', ''));
  if (!Number.isSafeInteger(amount) || amount <= 0) return { kind: 'failed' };
  const name = lines[2] && !NOT_A_NAME.test(lines[2]) ? lines[2] : null;
  return {
    kind: 'deposit',
    amount,
    name,
    nameNormalized: name ? normalizeName(name) : null,
    receivedAt: parseKstDate(lines[0], now),
  };
}

// 문자에는 연도가 없어 KST 기준 올해로 보고, 미래가 되면 작년으로 봄
function parseKstDate(text: string, now: Date): string | null {
  const m = text.match(DATE);
  if (!m) return null;
  const [mo, d, h, mi] = m.slice(1).map(Number);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  const year = Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Seoul', year: 'numeric' }).format(now));
  const at = (y: number) => new Date(Date.UTC(y, mo - 1, d, h - 9, mi));
  const date = at(year);
  return (date.getTime() > now.getTime() + 86_400_000 ? at(year - 1) : date).toISOString();
}
