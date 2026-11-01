import { NextResponse, type NextRequest } from 'next/server';
import { secretEquals } from '@/lib/auth';

// 관리자 Basic Auth. ADMIN_PASSWORD가 없으면 항상 거부함. HTTPS 전제
export function proxy(req: NextRequest) {
  const header = req.headers.get('authorization') ?? '';
  const decoded = header.startsWith('Basic ') ? Buffer.from(header.slice(6), 'base64').toString() : '';
  const password = decoded.slice(decoded.indexOf(':') + 1);

  if (header.startsWith('Basic ') && secretEquals(password, process.env.ADMIN_PASSWORD)) {
    return NextResponse.next();
  }
  return new NextResponse('인증이 필요합니다.', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="admin", charset="UTF-8"' },
  });
}

export const config = { matcher: ['/admin/:path*', '/api/admin/:path*'] };
