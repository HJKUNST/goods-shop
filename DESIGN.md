# goods-shop 설계

> 기준일: 2026-11-01 (일). 이전 판: `docs/history/`. 입력: `docs/PRD.md`, `goods-shop-payment/`, `04_pricing_bundle_naming.md` v6, `03_launch_plan.md`.
> 상태: BE-2~10, FE-1~6, FE-8 코드 완료 (11/1). 주문 API는 slug와 옵션을 받음 (`lib/pricing.ts`). BE-7은 임시 문자 형식. 실제 스키마는 `supabase/schema.sql`, 4장은 설계 당시 기록임. Supabase에는 아직 적용하지 않음. 결정 대기는 `docs/[PM] 결정안과 직접 처리 항목.md`.
> 3장과 달라진 점: 관리자 API 대신 서버 액션 `app/admin/actions.ts`를 씀. Basic Auth 환경의 CSRF를 Next의 Origin 검사로 막고 경로를 줄이기 위함. `/api/admin`에는 CSV 내보내기만 있음. 현장 수령 CSV 추가. 파서는 `lib/deposit.ts`, 저장은 `lib/ingest.ts`로 나눔.

---

## 1. 결정 요약

- **프로젝트 위치**: `건명원merch/goods-shop/`. `goods-shop-payment/`의 코드 10개 파일을 이관해 시작함
- **스택**: Next.js 16 + Supabase + Cloudflare Workers(OpenNext 어댑터). 11/1 Vercel에서 변경함. 코드 전환 완료 (INF-9). 시연 데이터는 `lib/catalog.ts`이며 실거래 때 DB로 연결함. 의존성은 `next`, `react`, `@supabase/supabase-js`, `@supabase/ssr`, `zod`, `server-only`, `tailwindcss`만 사용함. 디자인 기준은 `docs/[DES] Design Brief.md`
- **판매 기간**: 11/6 배포, 11/7 공개, 11/14 주문 마감 표기(실제 접수는 11/21까지, 11/15 결정), 11/30까지 택배 발송. 입금은 주문 후 24시간까지 받음
- **기존 코드 상태**: 주문 생성 API, 입금 안내 화면만 있음. `package.json`과 테이블 스키마가 없어 한 번도 실행되지 않은 코드임
- **일정 전제 변경**: PRD의 주말 이틀 일정은 오늘로 끝남. 남은 기간은 11/1~11/5임

---

## 2. PRD v1과 달라진 점

PRD v1을 그대로 구현하면 문제가 생기는 항목임. PRD v2에 모두 반영함.

| # | PRD 또는 기존 코드 | 문제 | 설계 결정 |
|---|---|---|---|
| 1 | 입금액 유일성은 대기 주문끼리만 보장 | 만료된 A의 금액이 B에게 재배정된 뒤 A가 늦게 입금하면, 규칙 2(금액 일치 + 이름 불일치)로 B가 자동 확정됨. 오매칭 0건 기준 위반 | 최근 96시간(입금 기한 24 + 늦은 입금 72) 안에 생성된 주문의 금액은 재사용하지 않음. `create_order`에서 검사하고 23505를 던져 기존 재시도 경로를 그대로 사용함 |
| 2 | `order_items`, `variants.price`만 존재 | `04` 문서의 묶음 5종과 재킷 변경 2종을 표현하지 못함 | `bundles`, `bundle_slots`, `order_lines` 추가 (4장) |
| 3 | `size`, `color` 필수 | 스티커에는 옵션이 없음 | `option_label` 하나로 통합함. 스티커는 빈 문자열 |
| 4 | 주소·우편번호 필수, 배송비 항상 부과 | `04` 문서의 12/12 현장 수령 무료를 표현하지 못함 | `fulfillment` 컬럼 추가. 현장 수령은 주소 없음, 배송비 0원 |
| 5 | 파싱 실패 시 원문만 저장 | `deposits.amount`, `received_at`이 `not null`이라 저장이 실패함 | 두 컬럼을 nullable로 변경하고 `match_result = 'parse_failed'` 추가 |
| 6 | `source_hash`가 파싱 결과 기반 | 파싱 실패 건은 해시를 만들 수 없음 | `sha256(raw_text)`로 변경함. 포워딩 템플릿은 문자 본문만 보내도록 설정함 |
| 7 | 입금 문자 파싱 | 출금 문자 금액이 대기 주문과 같으면 잘못 확정될 수 있음 | `입금` 키워드가 있는 문자만 처리하고 출금 문자는 저장 없이 200 응답함 |
| 8 | pg_cron이 만료 처리, 만료 이메일 발송 | pg_cron은 Resend를 호출하지 못함 | Cloudflare Cron Trigger가 10분마다 `/api/cron/expire`를 실행함. 라우트가 상태 변경과 이메일을 함께 처리함 |
| 9 | 주문 마감 처리 없음 | 11/21 이후에도 주문이 들어옴 | `SALE_CLOSES_AT` 환경변수를 API에서 검사하고 화면도 닫음 |
| 10 | CSV는 옵션별 수량만 있음 | 개별 발송에 필요한 주소 목록이 없음 | `?type=shipping` 추가. 셀 첫 글자 `= + - @`는 이스케이프하고 Excel용 BOM을 붙임 |
| 11 | 관리자는 Supabase Auth | `@supabase/ssr`, 콜백, 로그인 화면이 필요함. PRD도 계정 1개라 개인별 이력 이점이 없음 | HTTPS + Basic Auth + 32바이트 랜덤 비밀번호로 대체함. OpenNext가 Node Middleware를 지원하지 않아 `middleware.ts`로 둠 |
| 12 | `orders.deposit_id`와 `deposits.matched_order_id` | 같은 관계를 두 곳에 저장함 | `orders.deposit_id` 삭제 |
| 13 | `resend` SDK | `fetch` 한 번으로 가능함 | SDK 미설치 |
| 14 | `payment_method` 컬럼 | 카드 도입 전에는 쓰지 않음 | 보류. 도입 시 컬럼, 유니크 인덱스 조건, `unique_discount` 체크를 함께 변경함 |

**조건부 항목: HMAC 서명.** iOS 단축어에는 HMAC 동작이 없고, 안드로이드 포워딩 앱도 지원 여부가 앱마다 다름. 먼저 실기기에서 확인함(BE-1). 불가능하면 32바이트 Bearer 토큰으로 대체함. 비밀값이 휴대폰에 있는 점은 HMAC과 같고, 재전송은 `source_hash`가 막음.

---

## 3. 구조

```
goods-shop/
  app/
    page.tsx                      메인: 전면 키 비주얼 한 장
    about/page.tsx                브랜드 소개, 룩북
    shop/page.tsx                 단품·묶음 그리드. 현장 QR 진입점
    products/[slug]/page.tsx      상품 상세: 장바구니, 바로 주문
    bundles/[code]/page.tsx       묶음 상세: 슬롯별 사이즈 선택
    orders/lookup/, api/orders/lookup/  비회원 주문 조회 (F10)
    login/, auth/callback/, my/orders/  카카오 로그인과 내 주문 (F13)
    order/page.tsx                주문서: 장바구니(localStorage) 내용을 받아 서버에서 재계산
    orders/[orderNo]/             입금 안내 (이관)
    legal/{terms,refund,privacy}/page.tsx
    admin/page.tsx                주문 목록, 확인 큐, 문자 붙여넣기, 마지막 수신 시각
    api/orders/route.ts           (이관 후 수정)
    api/orders/[orderNo]/status/  (이관)
    api/deposits/ingest/route.ts  휴대폰 웹훅
    api/cron/expire/route.ts      Cron Trigger가 실행, Bearer 인증
    api/admin/orders/[id]/route.ts
    api/admin/deposits/route.ts   문자 수동 입력
    api/admin/export/route.ts
  lib/
    config.ts, supabase-admin.ts, order.ts   (이관)
    deposit.ts                    파싱 + 저장 + match_deposit 호출. 웹훅과 수동 입력이 공유
    mail.ts                       fetch로 Resend 호출, 템플릿 3종
    deposit.test.ts               node --test: 이름 정규화, 입금·출금·파싱 실패
  middleware.ts                   /admin, /api/admin Basic Auth
  supabase/
    schema.sql, seed.sql, functions.sql, test_match.sql
```

### 주문 상태 전이

PRD의 상태 다이어그램은 내보내기에서 빠져 있어 본문 기준으로 다시 정리함.

| 현재 | 다음 | 주체 | 조건 |
|---|---|---|---|
| `pending` | `paid` | 자동 | 금액 일치. 이름 불일치 시 `depositor_mismatch` 표시 |
| `pending` | `expired` | 크론 | `expires_at < now()` |
| `pending` | `cancelled` | 관리자 | 고객 요청 |
| `expired` | `needs_review` | 자동 | 만료 후 72시간 안에 금액 일치 입금 |
| `needs_review`, `expired` | `paid` | 관리자 | 입금 연결 |
| `needs_review` | `cancelled` | 관리자 | 환불 후 취소 |
| `paid` | `refunded` | 관리자 | 환불 기록 필수 |

- 크론 실행 전의 기한 경과 `pending` 주문에 입금되면 `paid`로 처리함. 금액이 아직 회수되지 않아 대상이 하나로 특정됨
- 이메일은 커밋 후 발송함. 실패해도 웹훅은 200을 반환하고 로그만 남김. 입금 안내 화면이 상태의 기준임

---

## 4. 스키마 변경

PRD 스키마에서 달라지는 부분만 적음.

```sql
alter table variants drop column size, drop column color;
alter table variants add column option_label text not null default '';

-- 묶음. 재킷 변경은 별도 행으로 둠 (총 7행)
create table bundles (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,   -- AUDIT, ELECTIVE, MAJOR, MAJOR_JACKET ...
  name text not null,
  price int not null check (price > 0),
  active boolean not null default true
);
create table bundle_slots (
  bundle_id uuid not null references bundles(id),
  product_id uuid not null references products(id),
  primary key (bundle_id, product_id)
);

-- 가격이 붙는 단위. 단품은 묶음 없는 줄, 묶음은 1개당 한 줄
create table order_lines (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  bundle_id uuid references bundles(id),
  label text not null,
  qty int not null check (qty > 0),
  unit_price int not null
);
-- 실물 단위. 마플 발주 CSV는 이 테이블을 집계함
drop table order_items;
create table order_items (
  line_id uuid not null references order_lines(id) on delete cascade,
  variant_id uuid not null references variants(id),
  qty int not null check (qty > 0),
  primary key (line_id, variant_id)
);

alter table orders
  add column fulfillment text not null default 'delivery'
    check (fulfillment in ('delivery', 'pickup')),
  alter column address drop not null,
  alter column zipcode drop not null,
  add check (fulfillment = 'pickup' or (address is not null and zipcode is not null)),
  drop column deposit_id;

alter table deposits
  alter column amount drop not null,
  alter column received_at drop not null;
```

`create_order`에 추가하는 검사:

```sql
if exists (
  select 1 from orders
  where amount_due = (p_order->>'amount_due')::int
    and created_at > now() - interval '96 hours'
) then
  raise exception 'amount in quarantine' using errcode = '23505';
end if;
```

- 기본 금액별 96시간 수용량은 99건임. 이미 50건이 차 있어도 10회 재시도 실패 확률은 약 0.1%임
- 현재 가격은 모두 1,000원 단위라 할인 후 금액이 다른 기본 금액과 겹치지 않음
- 이름 비교는 `match_deposit` 안에서 정규화 컬럼으로 수행함. 입금자명이 비어 있으면 앞부분 일치로 보지 않고 불일치 처리함

---

## 5. 운영 위험

| 위험 | 대응 |
|---|---|
| 휴대폰 꺼짐, 네트워크 끊김 | 관리자 화면에 마지막 수신 시각 표시. 은행 앱 내역을 붙여넣는 수동 입력 제공 |
| 입금 문자를 위조해 수신 번호로 보냄 | 수신 번호 비공개, 발신번호 필터. 마플 발주 전 `paid` 합계와 은행 거래내역을 대조함 (PM-7) |
| 주문 폭주로 금액 슬롯 소진 | 휴대폰 번호당 대기 주문 3건 제한. IP 제한은 Cloudflare 속도 제한 규칙에 분당 30회로 넉넉히 설정함. 11/7 현장은 같은 와이파이를 쓸 수 있어 낮게 잡으면 원우가 차단됨 |
| 고유 할인 비용 | 평균 500원/주문. 100건이면 약 5만 원. 수수료 3.3%가 없어져 품목별 20개 기준 132,660원을 아끼므로 순이득임 |
| 무료 플랜 제약 | Workers Free는 하루 요청 10만 건, 요청당 CPU 10ms임. 초과 요청은 오류 처리되므로 현장 주문 중 대시보드를 확인함. 실패하면 유료 플랜으로 올림. Supabase Free는 일시정지와 백업 제약이 있음. 판매 전 현재 약관 확인 필요 (INF-1) |

---

## 6. To-do

의존 관계상 **BE-1, PM-1~3을 가장 먼저 처리함.**

### PM

| ID | 할 일 | 기한 | 비고 |
|---|---|---|---|
| PM-1 | 구매안전서비스: 스마트스토어 이용확인증 발급, 사용 가능 확인 (11/2) | 11/2 | 완료. 약관에 등록번호 표시 |
| PM-2 | 통신판매업 신고: 직전년도 50회 미만으로 면제 (11/2) | 11/2 | 완료. 신고번호 표시 없음 |
| PM-3 | 사업자 계좌, 은행 입금 알림 신청, 문자 받을 휴대폰 확정 | 11/2 | 은행 미정. 정해지면 문자 샘플로 `BANK_PARSERS`에 파서 추가 |
| PM-4 | 품목별 사이즈·색상 확정 | 11/2 | 현재 문서에 없음. 시드 입력의 전제 |
| PM-5 | **완료 (11/2).** 주문 11/7~11/14, 발주 11/16, 11/30까지 발송, 12/12 현장 수령 | | 마플 평균 제작 영업일 5일 기준. 발주 전 재견적 필요 (11/12 만료) |
| PM-6 | 미결 정책 확정 | 11/3 | 주문 수량 미달 시 제작 여부(기본안: 전량 제작), 수수료 0% 반영 여부(기본안: `04` 가격 유지), 남는 금액 기부 대상과 동의, 11/12 견적 만료 재견적 |
| PM-7 | **초안 완료.** 운영 절차 작성: 확인 큐 담당, 환불 계좌 수집, 발주 전 대조 | 11/5 | |
| PM-8 | **초안 완료, 법률 검토 전.** 약관·환불·개인정보 문안 작성, 법률 검토 | 11/4 | 공급시기, 3영업일 환급 포함 |
| PM-9 | 지인 2~3명 실주문 테스트 진행 | 11/5 | 입금자명 다른 경우, 현장 수령 포함 |
| PM-10 | **초안 완료.** 11/7 QR, 단톡방 공지 문구에 실제 URL·마감일 반영 | 11/6 | `03`의 "명물" 표기는 삭제된 이름이라 수정 필요 |

### Design

| ID | 할 일 | 기한 | 비고 |
|---|---|---|---|
| DS-1 | 토큰 확정 완료: stone + 라임, Helvetica + Pretendard | 11/1 | `docs/[DES] Design Brief.md`. 기존 CSS의 파란 강조색은 교체 대상 |
| DS-2 | 메인, ABOUT, 전체 화면 메뉴, 컬렉션 그리드, 상품 상세, 묶음 상세 lo-fi | 11/3 | 티·모자 옆에 묶음 제안 (`04` 2-3) |
| DS-3 | **완료.** 묶음 사이즈 선택 UX | 11/3 | `FULL CREDIT`은 사이즈 선택이 여러 개임 |
| DS-4 | **완료.** 주문서: 배송/현장 수령 전환, 동의 | 11/3 | 스티커 단품 주문에 현장 수령 안내 |
| DS-5 | **완료.** 입금 안내 화면 토큰 교체, "주문 확인용 할인" 설명 문구 | 11/4 | |
| DS-6 | 8종 목업을 고해상도로 내보내기, 부족한 품목 제작 | 11/4 | 공개 시점 이미지. 현재 폴더는 Figma 캡처이며 일부 품목만 있음. 인쇄 파일의 잘림·명단 오류(`04` 4장 7~12번) 반영본 사용 |
| DS-8 | 전 품목 착용 룩북 촬영, 공개 후 교체 | (미정) | 11/6 전 촬영 불가. 메인 임시안은 바람막이 등판 목업 |
| DS-7 | **메일 완료.** 푸터, 법적 페이지 포함. 이메일 3종, 푸터, 법적 페이지 레이아웃 | 11/4 | |

### FE

| ID | 할 일 | 기한 | 의존 |
|---|---|---|---|
| FE-1 | **완료.** 메인, ABOUT, 전체 화면 메뉴, 컬렉션(카드 베일), 상품 상세, 묶음 상세, 마감 후 상태 | 11/3 | DS-2, BE-4 |
| FE-2 | **완료.** 시연 단계에서는 입금 안내 예시로 이동. 장바구니 + 바로 주문, 주문서: 현장 수령, 검증 오류 표시 | 11/3 | DS-3, DS-4 |
| FE-3 | **완료.** 입금 안내 화면을 `order_lines` 구조로 수정 | 11/4 | BE-5 |
| FE-4 | **완료.** 기한 지난 뒤에도 폴링 유지. 입금 안내의 만료 후 폴링 동작 점검 | 11/4 | 늦은 입금이 화면에 반영되는지 확인 |
| FE-5 | **완료 (초안).** `lib/legal.ts`. 공개 전 법률 검토 필요. 푸터, 약관·환불·개인정보 페이지 | 11/4 | PM-2, PM-8 |
| FE-6 | **완료.** 관리자: 주문 목록·필터, 확인 큐, 수동 확정·취소·환불, 문자 입력, 마지막 수신 시각 | 11/4 | BE-8 |
| FE-7 | 모바일 실기기 점검: 복사 버튼, 현장 QR 접속 | 11/5 | |

### BE

| ID | 할 일 | 기한 | 의존 |
|---|---|---|---|
| BE-1 | **실기기 스파이크**: 포워딩 무인 실행, HMAC 가능 여부, 실제 입금 문자 샘플 수집 | 11/1 | PM-3 |
| BE-2 | **완료.** 기존 코드 이관, 빌드 통과. 주문번호 `ML-` 접두어 제거. API·입금 안내는 BE-5, FE-3 전까지 새 스키마에서 동작하지 않음 | 11/1 | |
| BE-3 | **완료.** `schema.sql`: PRD + 4장 변경, RLS 전체 적용. 추가: `products.slug`, `deposits.processed_at`, 상태 전이 트리거, 금액 합계·현장 수령 제약 | 11/2 | |
| BE-4 | **완료 (사이즈 임시).** `seed.sql`: 8종 + 묶음 7행 (`04` 가격) | 11/2 | PM-4 |
| BE-5 | **완료.** `create_order` + `POST /api/orders` 수정: 묶음 슬롯 검증, 현장 수령, 96시간 격리, 마감 검사, 번호당 3건 제한 | 11/2 | BE-3 |
| BE-6 | **완료.** `functions.sql`의 `match_deposit` + `test_match.sql`: 4단계 + 늦은 입금 재배정 사례. `npm run test:db`로 실행. 동시 실행 잠금은 Supabase 적용 후 확인 필요 | 11/2 | BE-3 |
| BE-7 | **코드 완료 (임시 문자 형식).** `lib/deposit.ts`, `/api/deposits/ingest`, `deposit.test.ts` | 11/3 | BE-1, BE-6 |
| BE-8 | **완료 (서버 액션).** 관리자 API: 상태 전이 제한, 입금 연결, 문자 입력, CSV 2종 | 11/3 | BE-3 |
| BE-9 | **코드 완료 (실제 발송 미확인).** `lib/mail.ts`, 접수·입금 확인·만료 메일 연결 | 11/4 | INF-4 |
| BE-10 | **코드 완료 (크론 등록 전).** `/api/cron/expire` | 11/4 | INF-3 |
| BE-11 | curl로 매칭 결과 전체 재현, 실제 소액 입금 종단 테스트 | 11/5 | 전체 |

### Infra

| ID | 할 일 | 기한 | 비고 |
|---|---|---|---|
| INF-1 | **호스팅 결정 완료: Cloudflare Workers.** Supabase 플랜은 실거래 전까지 결정. 상업 사용 약관 직접 확인 필요 | 11/1 | 5장 무료 플랜 항목 참고 |
| INF-2 | 프로젝트 생성, git 초기화, 환경변수 등록 | 11/1 | 현재 git 저장소 아님. `SUPABASE_SERVICE_ROLE_KEY` 등 비밀값은 커밋 금지 |
| INF-3 | Cron Trigger 10분 주기 등록 (`wrangler` 설정). 커스텀 Worker의 `scheduled`에서 만료 처리 실행 | 11/4 | UTC 기준. INF-9 후 |
| INF-4 | 도메인 연결, Resend 발신 도메인 인증 | 11/3 | DNS 전파 시간을 고려해 먼저 시작함 |
| INF-5 | Cloudflare 속도 제한 규칙 | 11/4 | 분당 30회. 무료 플랜 규칙 수와 기간 조건 확인 필요 |
| INF-6 | 백업 경로 구성과 복원 1회 확인 | 11/5 | 거래 기록 5년 보존 요건 |
| INF-7 | 문자 수신 휴대폰 고정: 절전 예외, 전원, 알림 권한 | 11/5 | 11/7~11/22 상시 가동 |
| INF-9 | **완료 (11/1). 시연 배포: https://goods-shop.hjkunst.workers.dev. `SITE_PASSWORD`로 사이트 전체 Basic Auth, 정적 파일 포함. 실거래 공개 때 비밀값 삭제. gzip 약 1.4MB.** Cloudflare Workers 전환: OpenNext 어댑터와 `wrangler` 설정, `nodejs_compat`, `proxy.ts` 교체, 환경변수 없이도 빌드되도록 Supabase 클라이언트 지연 생성, Worker 크기와 CPU 측정 | 시연 배포 전 | 실패 시 원인과 대안 보고 |
| INF-8 | 오픈 직전 점검: 운영 환경변수, 테스트 데이터 삭제, 검색 제외 | 11/6 | |

### 오픈 판정 (11/6)

아래가 모두 충족되어야 공개함.

- 실제 입금 1건이 5분 안에 자동 확정되고 메일이 도착함
- `test_match.sql` 전체 통과, 늦은 입금 재배정 사례에서 오매칭 없음
- 사업자 판매 구조의 확인 항목 처리, PM-8 법적 문안 완료
- 출금 문자와 파싱 실패 문자가 주문을 확정하지 않음

---

### 11/1 추가 결정

비회원 주문과 카카오 로그인을 함께 제공함 (사용자 결정). 주문 조회를 P0로 올림. 코드 완료, 실제 카카오 로그인은 INF-10 후 확인함.

| ID | 할 일 | 비고 |
|---|---|---|
| INF-10 | 카카오 앱 등록, Supabase Kakao 공급자 설정, 환경변수 `SUPABASE_ANON_KEY` | 절차: `docs/[PM] 결정안과 직접 처리 항목.md` 8장 |
| FE-8 | **완료.** 주문 조회, 로그인, 내 주문, 법적 페이지 Figma 반영 | |

## 7. 이번 범위에서 제외

| 제외 | 추가 시점 |
|---|---|
| 알림톡(F11), 현금영수증(F12) | 알림톡은 오픈 후 문의량을 보고 결정. 현금영수증은 입력란 제거 상태. 세무 확인 후 복구 여부 결정 |
| 메일 재발송, 발송 이력 테이블 | 메일 실패가 실제로 반복될 때 |
| 재고 관리, 자체 회원가입, 카드 결제 | PRD 비목표 |
