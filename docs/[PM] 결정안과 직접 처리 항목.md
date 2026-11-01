# [PM] 결정안과 직접 처리 항목

> 기준일: 2026-11-01. INF-1, PM-1, PM-2, PM-4, PM-5 대상. Claude가 조사해 만든 제안이며 계정 생성, 신고, 계약은 처리되지 않았음.
> 법률 관련 내용은 공개 자료 요약이고 법률 자문이 아님. 조문과 현행 기준은 `law.go.kr` 또는 관할 구청에서 확인 필요.

---

## 1. 가장 큰 문제: 11/7 오픈 가능 여부

통신판매업 신고에는 사업자등록과 구매안전서비스 이용확인증(또는 제외 사유 소명자료)이 필요함. 현재 설계는 은행 계좌로 직접 입금받는 구조이고, 이용확인증을 발급해 줄 서비스가 없음. **PM-1이 풀려야 PM-2를 신청할 수 있고, 처리에 약 3일이 걸리므로 11/3까지는 접수해야 11/6 전에 번호를 받을 수 있음.**

---

## 2. PM-1 에스크로

| 안 | 내용 | 설계 영향 | 위험 |
|---|---|---|---|
| A. PG 에스크로 가상계좌 | PG에 가입하고 입금 수단만 교체 | 입금 매칭을 PG 웹훅으로 교체. 고유 할인과 문자 전달이 필요 없어짐 | 심사 기간. 11/7 전 승인 여부를 PG에 확인해야 함 |
| B. 소비자피해보상보험 | 보증보험 가입 후 증서 제출 | 코드 변경 거의 없음. 주문서 문구만 변경 | 사업자 요건과 보험료를 보험사에 확인해야 함 |
| C. 오픈마켓 병행 | 스마트스토어 등의 이용확인증으로 신고하고, 고객이 원하면 그 채널로 결제 | 주문서의 에스크로 선택 시 외부 링크로 안내 | 이 사이트 입금 주문에도 충분한지 확인해야 함 |
| D. 신고·의무 면제 해당 여부 | 소규모 거래 면제 기준(거래 횟수, 간이과세자 등) 확인 | 없음 | 면제 범위가 불명확함. 구청이나 전문가 확인 없이 쓰면 안 됨 |

**제안: 내일 오전 구청에 D와 C를 먼저 전화로 확인하고, 안 되면 B를 진행함.** A는 품질은 가장 좋지만 일정상 11/7에 맞추기 어렵고 이미 만든 입금 매칭을 다시 만들어야 함.

**구청과 전문가에게 물을 것**
1. 선주문 규모(품목별 수십 개, 기간 2주)와 판매 주체가 면제 대상인지
2. 고객 선택형 에스크로를 외부 채널 링크로 안내해도 의무를 이행한 것인지
3. 판매 주체가 누구인지. `.env.example`에 있던 `뮤트 랩스(김희주)`가 실제 판매자인지, 제작자 2인 분배 구조에서 문제가 없는지
4. 목업 이미지로 선결제를 받을 때 필요한 고지

---

## 3. PM-2 통신판매업 신고

직접 신청해야 함. 대리 신청 불가.

1. 사업자등록 상태 확인. 없으면 먼저 등록
2. PM-1 결과로 이용확인증 또는 소명자료 준비
3. 정부24에서 `통신판매업 신고` 검색 후 온라인 신청
4. 처리 후 신고증 출력. 온라인 출력은 기한이 있다는 안내가 있으므로 받자마자 저장함
5. 상호, 대표자, 사업자등록번호, 신고번호, 주소, 연락처를 Claude에게 전달 (푸터 반영, FE-5)

처리 기간은 자료마다 1~4일로 다름. 관할 구청에 확인 필요.

---

## 4. PM-4 사이즈와 색상

마플의 품목별 사이즈 표를 공개 자료에서 찾지 못해 값을 정하지 못함. 시드는 의류 4종에 임시로 `S, M, L, XL`을 넣었고, 치수표는 비어 있음.

| 상품 | 제작 품목 (`04`) | 색상 | 사이즈 구성 | 치수표 |
|---|---|---|---|---|
| `LECTURED BY TEE` | 프린트스타 14수 헤비 티 | 블랙 | (미정) | (미정) |
| `建明苑 TEE` | 길단 42000 기능성 티 | 블랙 | (미정) | (미정) |
| `ONE MIND WINDBREAKER` | 후드 바람막이 | 블랙 | (미정) | (미정) |
| `NEW WORLD JACKET` | 랜더스 520 점퍼 | 블랙 | (미정) | (미정) |
| `(UNOFFICIAL) PHILOSOPHER CAP` | 베이직 볼캡 | 베이지 | 프리 사이즈로 가정 (확인 필요) | 조절 범위 (미정) |
| 스티커 3종 | | | 없음 | `04`의 규격 사용 |

**할 일:** 마플 상품 페이지나 담당자에게서 표를 받아 위 표를 채움. 가격이 사이즈별로 다른지(`2XL` 추가금 등)도 확인함. 다르면 `04` 가격과 묶음가에 영향을 줌.

---

## 5. PM-5 일정

문서마다 마감일이 다름: `03` 11/14, 기존 `.env.example` 11/15와 발송 11/28, `DESIGN.md` 11/21.

| 안 | 마감 | 발주 | 제작 3주 완료 | 12/12 현장 수령 |
|---|---|---|---|---|
| A | 11/14 (토) | 11/16 (월) | 12/7 | 가능. 여유 5일 |
| B | 11/21 (토) | 11/23 (월) | **12/14** | **불가능** |

입금 기한 24시간을 고려하면 마지막 입금은 마감 다음 날이고, 발주는 그다음 영업일임. `03`은 제작 3주를 조건으로 잡았음.

**제안: 마플에 납기를 먼저 확인함. 12/12 전 납품을 11/23 발주로 보장받지 못하면 11/14로 앞당김.** 코드는 `SALE_CLOSES_AT` 값 하나만 바꾸면 되며 현재 11/21로 예시되어 있음.

- 마플 견적이 11/12에 만료됨 (PM-6). 어느 안이든 발주 시점에 재견적이 필요하며 가격이 오르면 마진을 다시 계산해야 함
- 발송 예정일을 **구체적 날짜로** 정해야 함. PRD 법적 요건이며 상품 화면, 주문서 동의, 접수 메일에 들어감. `SHIP_NOTICE`가 비어 있으면 입금 안내 화면과 메일이 오류를 내므로 날짜 없이 공개되지 않음
- 현장 수령 장소와 문의처도 함께 확정함

---

## 6. INF-1 플랜

**결정 (11/01, 사용자): 호스팅은 Cloudflare Workers.** 시연과 실거래에 같은 곳을 씀. 이전의 Vercel 시연 후 전환 결정을 대체함 (`docs/history/`).

| 서비스 | 단계 | 플랜 | 비용 | 확인할 것 |
|---|---|---|---|---|
| Cloudflare Workers | 시연, 실거래 | Free | $0 | 상업 사용 금지 조항이 없다는 것은 2차 자료 기준임. 주문을 열기 전에 약관을 직접 확인함 |
| Supabase | 시연 | 사용 안 함 | $0 | |
| Supabase | 실거래 | Pro 제안 (미결정) | 월 $25 | Free는 일시 정지와 백업 제약이 있어 거래 기록 5년 보존 요건에 부족할 수 있음 |

- Workers Free 한도: 하루 요청 10만 건, 요청당 CPU 10ms. CPU가 부족하면 유료 플랜으로 올림
- 마감과 배송이 끝난 뒤 Supabase를 낮추려면 그 전에 전체 데이터를 내보내 5년 보관 위치를 정함 (INF-6)

---

## 7. 계정 생성 후 순서

1. Supabase 프로젝트 생성. 리전은 서울 권장
2. SQL 편집기에서 `supabase/schema.sql`, `functions.sql` 순서로 실행
3. `test_match.sql` 실행. 끝에서 rollback하므로 데이터가 남지 않음
4. PM-4 반영 후 `seed.sql` 실행, `test_order.sql` 실행
5. Cloudflare 로그인 (`npx wrangler login`), 비밀값은 `wrangler secret`으로 입력, Cron Trigger 설정
6. 동시 입금 잠금 확인 (PGlite로는 검증하지 못한 항목)

---

## 8. 카카오 로그인 설정 (INF-10)

Supabase 프로젝트 생성 후 직접 진행함.

1. [Kakao Developers](https://developers.kakao.com)에서 앱 생성
2. REST API 키의 Kakao Login Redirect URI에 `https://<project-ref>.supabase.co/auth/v1/callback` 입력, Client Secret 활성화
3. 카카오 로그인 설정에서 State를 켜고, 동의 항목에 `profile_nickname`만 설정
4. Supabase의 Authentication, Providers, Kakao에 Client ID와 Secret 입력, **Allow users without an email** 켜기
5. Supabase의 Redirect URL 허용 목록에 `<SITE_URL>/auth/callback` 추가
6. Publishable(anon) 키를 `SUPABASE_ANON_KEY`로 등록

이메일(`account_email`)은 비즈 앱에서만 받을 수 있어 요청하지 않음. 주문서에서 따로 받음.

확인할 것: 탈퇴 요청 처리 방법, 카카오 앱 검수 조건, 인앱 브라우저 로그인 동작.

---

## 9. 출처

- [Supabase Kakao 로그인](https://supabase.com/docs/guides/auth/social-login/auth-kakao)
- [Vercel Hobby 플랜](https://vercel.com/docs/plans/hobby) (변경 사유)
- [OpenNext Cloudflare](https://opennext.js.org/cloudflare)
- [Cloudflare Workers 제한](https://developers.cloudflare.com/workers/platform/limits/)
- [Cloudflare Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
- [Supabase 프로젝트 일시 정지](https://supabase.com/docs/guides/platform/project-pausing)
- [Supabase 요금](https://supabase.com/pricing)
- [토스페이먼츠: 통신판매업 신고 방법](https://www.tosspayments.com/blog/articles/34665)
- [강남구청: 통신판매업 신규신고(개인)](https://www.gangnam.go.kr/board/B_000060/1071199/view.do)
- [강동구청 안내](https://www.gangdong.go.kr/web/newportal/bbs/b_068/111603)
- [더체크: 온라인몰 에스크로](https://thecheck.co.kr/online-store-escrow-consumer-protection/)
