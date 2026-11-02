// 일정과 공개 상태. 값이 정해지면 여기만 고침. 약관, 상품 화면, 메뉴, 주문서, 메일이 함께 바뀜
export const ORDER_PERIOD = '(미정)'; // 예: 11월 7일부터 11월 21일까지
export const SHIP_BY = '(미정)'; // 예: 12월 7일
export const PICKUP_PLACE = '장소 (미정)';
// 실거래 공개 때 true. 시연 안내 문구를 끔. 주문 접수 자체는 SUPABASE_URL과 SALE_CLOSES_AT이 정함
export const LIVE = false;

export const SHIP_NOTICE = `PRE-ORDER ${ORDER_PERIOD}. ${SHIP_BY}까지 발송해요.`;
