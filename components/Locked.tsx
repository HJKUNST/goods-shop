// 시연 단계의 주문 버튼. 실거래로 넘어가면 장바구니와 주문으로 교체함
export default function Locked() {
  return (
    <div>
      <button type="button" aria-disabled="true" className="h-13 w-full bg-stone-200 text-base font-medium text-stone-600">오픈 준비 중</button>
      <p className="mt-2 text-sm text-stone-600">아직 주문을 받지 않아요. 일정이 정해지면 공지해요.</p>
    </div>
  );
}
