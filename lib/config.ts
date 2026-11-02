import 'server-only';
import { CONTACT } from './legal';
import { SHIP_NOTICE } from './schedule';

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} 환경변수가 없습니다.`);
  return v;
}

export const SHIPPING_FEE = Number(process.env.SHIPPING_FEE ?? 3000);
export const PAYMENT_WINDOW_HOURS = 24;

// 값이 없거나 잘못되면 닫힌 것으로 봄. 잘못된 설정으로 마감 후 주문을 받지 않기 위함
export function isSaleClosed(now = new Date()): boolean {
  const closesAt = new Date(process.env.SALE_CLOSES_AT ?? '');
  return Number.isNaN(closesAt.getTime()) || now >= closesAt;
}

// 날짜 없이 주문을 받지 않음
function shipNotice(): string {
  if (SHIP_NOTICE.includes('미정')) throw new Error('lib/schedule.ts의 주문 기간과 발송일이 없습니다.');
  return SHIP_NOTICE;
}

export function getShopConfig() {
  return {
    bank: {
      name: required('BANK_NAME'),
      account: required('BANK_ACCOUNT'),
      holder: required('BANK_HOLDER'),
    },
    shipNotice: shipNotice(),
    contact: CONTACT,
    tossBank: process.env.TOSS_BANK_NAME || null, // 토스 링크에 넣는 은행 이름. 비우면 버튼을 숨김
  };
}

export type ShopConfig = ReturnType<typeof getShopConfig>;
