import 'server-only';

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

export function getShopConfig() {
  return {
    bank: {
      name: required('BANK_NAME'),
      account: required('BANK_ACCOUNT'),
      holder: required('BANK_HOLDER'),
    },
    shipNotice: required('SHIP_NOTICE'), // 예약 마감일과 발송 예정일을 구체적 날짜로 씀
    contact: required('CONTACT_TEXT'),
    escrowGuideUrl: process.env.ESCROW_GUIDE_URL || null,
  };
}

export type ShopConfig = ReturnType<typeof getShopConfig>;
