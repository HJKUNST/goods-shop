'use client';

import { useEffect, useRef, type ReactNode } from 'react';

// 카드가 처음 보일 때 베일을 한 번 빼고 지움. 움직임 줄이기 설정은 CSS가 베일을 끔
export default function VeilGrid({ children, className }: { children: ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const veils = root.current?.querySelectorAll<HTMLElement>('.veil');
    if (!veils?.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const v = e.target as HTMLElement;
          io.unobserve(v);
          v.dataset.state = 'out';
          v.addEventListener('animationend', () => { v.dataset.state = 'gone'; }, { once: true });
        }
      },
      { threshold: 0.15 },
    );
    veils.forEach((v) => io.observe(v));
    return () => io.disconnect();
  }, []);

  return <div ref={root} className={className}>{children}</div>;
}
