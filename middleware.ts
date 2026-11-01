import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { secretEquals } from '@/lib/auth';

// OpenNext가 Node Middleware를 지원하지 않아 proxy.ts 대신 일반 Middleware로 둠
// /admin: ADMIN_PASSWORD. 값이 없으면 항상 거부함
// 그 외: SITE_PASSWORD가 있을 때만 사이트 전체를 잠금 (시연 단계). 실거래 공개 때 비밀값을 지움
// 휴대폰 웹훅과 크론은 브라우저가 아니고 자체 Bearer 인증이 있어 제외함
const OWN_AUTH = ['/api/deposits/ingest', '/api/cron/'];

function passwordOf(req: NextRequest): string {
  const header = req.headers.get('authorization') ?? '';
  if (!header.startsWith('Basic ')) return '';
  try {
    const decoded = atob(header.slice(6));
    return decoded.slice(decoded.indexOf(':') + 1);
  } catch {
    return '';
  }
}

// 로그인 세션 갱신. 로그인 정보를 쓰는 경로에서만 실행함
const SESSION_PATHS = ['/my', '/login', '/api/orders'];

async function withSession(req: NextRequest): Promise<NextResponse> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key || !SESSION_PATHS.some((p) => req.nextUrl.pathname.startsWith(p))) return NextResponse.next();

  let res = NextResponse.next({ request: req });
  const client = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll(list, headers) {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        Object.entries(headers).forEach(([k, v]) => res.headers.set(k, v));
      },
    },
  });
  try {
    await client.auth.getClaims();
  } catch (err) {
    console.error('[middleware] session refresh failed', err); // 비회원 주문을 막지 않음
  }
  return res;
}

const denied = (realm: string) =>
  new NextResponse('인증이 필요합니다.', {
    status: 401,
    headers: { 'WWW-Authenticate': `Basic realm="${realm}", charset="UTF-8"` },
  });

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const password = passwordOf(req);

  if (pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) {
    return password && (await secretEquals(password, process.env.ADMIN_PASSWORD)) ? NextResponse.next() : denied('admin');
  }

  const sitePassword = process.env.SITE_PASSWORD;
  if (sitePassword && !OWN_AUTH.some((p) => pathname.startsWith(p)) && !(password && (await secretEquals(password, sitePassword)))) {
    return denied('goods-shop');
  }
  return withSession(req);
}
