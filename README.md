# goods-shop

건명원 2026 FALL 굿즈 선주문 사이트. 무통장입금으로 주문을 받고, 입금 문자의 금액과 입금자명을 주문과 맞춰 입금을 자동 확인함.

판매자: 뮤트 랩스 (사업자 판매, 통신판매업 신고 면제, 구매안전서비스 가입). 입금 계좌: 국민은행.

현재 상태: 비밀번호로 잠긴 단계. Supabase 연결과 국민은행 문자 파서까지 배포함 (2026-11-02). 주소: https://goods-shop.hjkunst.workers.dev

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

## 주문과 입금 흐름

```mermaid
sequenceDiagram
    actor C as 구매자
    participant S as 사이트 (Workers)
    participant DB as Supabase
    participant B as 국민은행
    participant P as 판매자 아이폰 (단축어)
    actor A as 관리자

    C->>S: 주문서 제출
    S->>DB: 주문 저장 (정가, 고유 할인 없음)
    S-->>C: 입금 안내 화면, 접수 메일 (문자는 Solapi 설정 시)
    C->>B: 안내 금액을 주문자 이름으로 입금
    B-->>P: 입금 문자 (1644-9999)
    P->>S: POST /api/deposits/ingest (Bearer 토큰)
    S->>S: 문자 파싱 (BANK_SMS_FORMAT=kb)
    S->>DB: match_deposit: 금액 + 입금자명으로 대기 주문과 연결
    alt 금액과 이름이 맞는 주문이 1건 (또는 같은 금액 주문이 1건뿐)
        DB-->>S: exact 또는 amount_only (이름 불일치 표시)
        S-->>C: 입금 확인 메일 (문자는 Solapi 설정 시)
    else 후보가 여럿, 연결 안 됨, 파싱 실패
        S-->>A: 관리자 화면 확인 대기 목록
        A->>DB: 직접 연결 또는 문자 직접 입력
    end
    Note over S,DB: Cron 10분마다: 24시간 지난 미입금 주문 취소, 취소 메일
```

## 구매자 안내

| 시점 | 화면 | 메일 (Resend) | 문자 (Solapi) |
|---|---|---|---|
| 주문 접수 | 입금 안내 화면: 금액, 계좌, 기한 | 금액, 계좌, 기한, 주문 링크 | 금액, 계좌, 기한, 주문 링크. 하루 `SMS_DAILY_LIMIT`건까지 |
| 입금 확인 | 주문 링크에서 상태 확인 | 입금 확인 | 입금 확인과 주문 링크 |
| 기한 만료 | 주문 링크에서 상태 확인 | 주문 취소 안내 | 보내지 않음 |

문자는 `SOLAPI_API_KEY`, `SOLAPI_API_SECRET`, `SMS_FROM` 셋이 모두 있어야 나감. 2026-11-02 결정으로 Solapi는 쓰지 않으며 구매자 안내는 화면과 메일만 씀. 메일과 문자가 실패해도 주문과 입금 처리는 되돌리지 않음.

## 시스템 구성

```mermaid
flowchart LR
    C[구매자 브라우저] --> W[Cloudflare Workers<br/>Next.js OpenNext]
    W --> DB[(Supabase Postgres)]
    W --> R[Resend 메일]
    W -.선택.-> SM[Solapi 문자]
    K[Kakao 로그인] -.선택.-> W
    BK[국민은행 입금 문자] --> PH[판매자 아이폰<br/>단축어 자동화] --> W
    CR[Cron 10분] --> W
    AD[관리자 /admin] --> W
```

| 항목 | 값과 위치 |
|---|---|
| 입금 문자 형식 | `BANK_SMS_FORMAT=kb`. 원문 형식: `[KB]날짜 시각`, 계좌, 이름, 입금, 금액, 잔액이 한 줄씩. `lib/deposit.ts` |
| 문자 전달 | 아이폰 단축어: 메시지 자동화 (보낸 사람 1644-9999, `입금` 포함) → URL 콘텐츠 가져오기 POST, 본문 JSON `{"text": 메시지}` |
| 인증 | 문자 수신은 `DEPOSIT_WEBHOOK_TOKEN`, Cron은 `CRON_SECRET`, 관리자는 `ADMIN_PASSWORD`. 사이트 비밀번호와 별개 |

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
