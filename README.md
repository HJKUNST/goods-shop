# goods-shop

건명원 2026 FALL 굿즈 선주문 사이트. 무통장입금으로 주문을 받고, 주문마다 다른 금액과 입금 문자를 맞춰 입금을 자동 확인함.

현재 상태: 비밀번호로 잠긴 시연 단계. 실제 주문은 받지 않음. 시연 주소: https://goods-shop.hjkunst.workers.dev

## 스택

Next.js 16, Supabase(Postgres), Cloudflare Workers(OpenNext), Tailwind CSS v4, Resend. 문자 안내는 Solapi(선택).

## 실행

```bash
npm install
npm run dev
```

http://localhost:3000 에서 열림. `SUPABASE_URL`이 없으면 시연 모드로 동작하며, 주문서를 제출해도 접수되지 않고 입금 안내 예시(`/orders/preview`)로 이동함.

## 테스트

```bash
npm test          # 코드 테스트
npm run test:db   # DB 테스트. PGlite를 쓰므로 Docker와 Supabase 계정이 필요 없음
```

PGlite는 연결이 하나뿐이라 동시 입금 잠금은 검증하지 못함. 실제 Supabase에서 확인함.

## 배포

```bash
npm run cf:deploy
```

`wrangler.jsonc`의 진입점은 `custom-worker.ts`이고, 만료 처리 Cron을 10분마다 실행함. 비밀값은 저장소에 넣지 않고 `.env.example`의 이름으로 Cloudflare에 등록함. 설정 순서는 `docs/[PM] 결정안과 직접 처리 항목.md` 7장에 있음.

`SUPABASE_URL`을 넣으면 시연 모드가 꺼지므로 마지막에 넣음.

## 값을 바꾸는 곳

| 내용 | 위치 |
|---|---|
| 주문 기간, 발송일, 수령 장소, 공개 상태 | `lib/schedule.ts` |
| 판매자 정보, 문의처, 약관 문안 | `lib/legal.ts` |
| 화면의 상품과 가격 | `lib/catalog.ts` |
| 주문에 쓰는 상품과 가격 | `supabase/seed.sql` (`lib/catalog.ts`와 같아야 하며 테스트가 대조함) |
| 은행별 입금 문자 형식 | `lib/deposit.ts`의 `BANK_PARSERS`, 환경변수 `BANK_SMS_FORMAT` |

## 구조

| 경로 | 내용 |
|---|---|
| `app/` | 화면과 API. 주문 `api/orders`, 입금 문자 수신 `api/deposits/ingest`, 만료 `api/cron/expire`, 관리자 `admin` |
| `components/` | 공통 화면 요소 |
| `lib/` | 가격 계산, 입금 문자 파서, 메일, 문자, 속도 제한 |
| `supabase/` | 스키마, 함수, 시드, DB 테스트 |
| `docs/` | PRD, 디자인 브리프, 운영과 법률 문서. 이전 판은 `docs/history/` |

## 문서

- 제품 요구사항: `docs/PRD.md`
- 구현 설계: `DESIGN.md`
- 결정 사항과 직접 처리할 일: `docs/[PM] 결정안과 직접 처리 항목.md`
- 운영 절차: `docs/[PM] 운영 절차.md`
- 법령 확인과 약관 초안: `docs/[PM] 법령 원문 확인.md`, `docs/[PM] 법적 문안 초안.md`

법률 관련 문서는 법률 자문이 아님.
