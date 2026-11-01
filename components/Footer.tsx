import { NOTICE } from '@/lib/catalog';

export default function Footer() {
  return (
    <footer className="space-y-1 px-4 pt-6 pb-8 text-sm text-stone-600 lg:px-6">
      <p>{NOTICE}</p>
      <p>이용약관, 환불 정책, 개인정보처리방침, 사업자 정보는 판매 전에 공개해요.</p>
    </footer>
  );
}
