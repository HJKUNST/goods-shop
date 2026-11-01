// 빈 Postgres(PGlite)에 스키마와 함수를 올리고 test_match.sql을 실행함. Docker와 Supabase 계정이 필요 없음.
// ponytail: 단일 연결이라 동시 매칭의 잠금은 검증하지 못함. 실제 Supabase에서 확인함.
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');

const db = new PGlite();
// Supabase에 이미 있는 역할과 auth.users를 흉내 냄
await db.exec('create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users (id uuid primary key);');
await db.exec(sql('./schema.sql'));
await db.exec(sql('./functions.sql'));

await db.exec(sql('./seed.sql'));

for (const f of ['./test_match.sql', './test_order.sql']) {
  const results = await db.exec(sql(f));
  console.log(f, results.flatMap((r) => r.rows).at(-1)?.result);
}
