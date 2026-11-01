export default function BuyButtons({ onBuy, onAdd, message }: { onBuy: () => void; onAdd: () => void; message?: string }) {
  return (
    <div className="space-y-2">
      {message && <p role="alert" className="text-sm font-medium">{message}</p>}
      <button type="button" onClick={onBuy} className="h-13 w-full bg-lime text-base font-medium text-stone-900">바로 주문</button>
      <button type="button" onClick={onAdd} className="h-13 w-full bg-stone-900 text-base font-medium text-white">장바구니에 담기</button>
    </div>
  );
}
