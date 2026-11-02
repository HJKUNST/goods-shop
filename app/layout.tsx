import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import CartProvider from '@/components/Cart';
import './globals.css';

export const metadata: Metadata = {
  title: { default: '建明苑 2026 FALL', template: '%s | 建明苑 2026 FALL' },
  description: 'Lectured in Anguk. Worn everywhere.',
  robots: { index: false, follow: false }, // 실거래에도 유지 (11/2 결정). 공지방과 현장 QR로만 안내함
};
export const viewport: Viewport = { themeColor: '#fafaf9' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
      </head>
      <body><CartProvider>{children}</CartProvider></body>
    </html>
  );
}
