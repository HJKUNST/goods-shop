'use client';

import { useState } from 'react';
import type { CartItem } from '@/lib/cart';
import type { Product } from '@/lib/catalog';
import BuyButtons from './BuyButtons';
import { useCart } from './Cart';
import SizePicker from './SizePicker';

export default function ProductBuy({ product }: { product: Product }) {
  const { add, buyNow } = useCart();
  const [size, setSize] = useState<string>();
  const [missing, setMissing] = useState(false);

  const item = (): CartItem | null => {
    if (product.sized && !size) {
      setMissing(true);
      return null;
    }
    return { kind: 'product', slug: product.slug, size: size ?? '', qty: 1 };
  };

  return (
    <>
      {product.sized && (
        <div>
          <p className="text-sm font-semibold">사이즈</p>
          <SizePicker label={product.name} value={size} onChange={(s) => { setSize(s); setMissing(false); }} />
          <p className="text-sm text-stone-600">사이즈 구성과 치수표는 준비 중이에요. 위 값은 예시예요.</p>
        </div>
      )}
      <BuyButtons
        message={missing ? '사이즈를 골라 주세요.' : undefined}
        onBuy={() => { const i = item(); if (i) buyNow(i); }}
        onAdd={() => { const i = item(); if (i) add(i); }}
      />
    </>
  );
}
