'use client';

import { useState, type FormEvent } from 'react';

const MESSAGE: Record<string, string> = {
  not_found: '주문을 찾지 못했어요. 주문번호와 휴대폰 번호를 확인해 주세요. 여러 번 틀리면 1시간 동안 조회할 수 없어요.',
  rate_limited: '조회가 많이 들어오고 있어요. 몇 분 뒤 다시 시도해 주세요.',
  not_configured: '주문 조회는 공동구매가 시작되면 열려요.',
};

export default function LookupForm() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/orders/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNo: form.get('orderNo'), phoneLast4: form.get('phoneLast4') }),
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (json.url) {
        window.location.assign(json.url);
        return;
      }
      setError(MESSAGE[json.error ?? ''] ?? '조회하지 못했어요. 잠시 후 다시 시도해 주세요.');
    } catch {
      setError('조회하지 못했어요. 연결을 확인하고 다시 시도해 주세요.');
    }
    setBusy(false);
  }

  const field = 'mt-1 w-full border-b border-stone-900 bg-transparent py-2 text-base outline-offset-2';
  return (
    <form onSubmit={submit} className="space-y-5">
      <label className="block text-sm font-medium">주문번호
        <input name="orderNo" required maxLength={20} autoCapitalize="characters" autoComplete="off" placeholder="1107-A2B3" className={field} />
      </label>
      <label className="block text-sm font-medium">휴대폰 번호 뒤 4자리
        <input name="phoneLast4" required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off" className={field} />
      </label>
      {error && <p role="alert" className="text-sm">{error}</p>}
      <button disabled={busy} className="h-13 w-full bg-lime text-base font-medium text-stone-900 disabled:bg-stone-200 disabled:text-stone-600">{busy ? '찾는 중' : '주문 찾기'}</button>
    </form>
  );
}
