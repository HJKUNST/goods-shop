// tsconfig에서 제외함. .open-next는 빌드 후에 생기므로 next build 타입 검사에 넣으면 깨끗한 환경에서 실패함
import { default as handler } from './.open-next/worker.js';

type Env = { CRON_SECRET?: string; SITE_URL?: string };
type Ctx = { waitUntil(p: Promise<unknown>): void };

// OpenNext 기본 Worker에 Cron Trigger만 더함. 일정은 wrangler.jsonc의 triggers
export default {
  fetch: handler.fetch,
  scheduled(_event: unknown, env: Env, ctx: Ctx) {
    const url = new URL('/api/cron/expire', env.SITE_URL ?? 'https://goods-shop.hjkunst.workers.dev');
    const req = new Request(url, { method: 'POST', headers: { Authorization: `Bearer ${env.CRON_SECRET ?? ''}` } });
    ctx.waitUntil(
      Promise.resolve(handler.fetch(req, env, ctx)).then(async (res: Response) => {
        if (!res.ok) console.error('[cron] expire failed', res.status, await res.text());
      }),
    );
  },
};

export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from './.open-next/worker.js';
