---
name: goods-shop-design
description: 건명원 굿즈 드롭 사이트(goods-shop)의 화면을 설계·구현·수정할 때 먼저 읽는 프로젝트 디자인 규약. 토큰, 레퍼런스, 금지 사항, 충돌 시 우선순위를 담음.
---

# goods-shop 디자인 규약

전체 근거와 결정 기록: `docs/[DES] Design Brief.md`. 값이 바뀌면 이 파일과 브리프를 함께 고치고 날짜를 남김.

갱신: 2026-11-01

## 우선순위

사용자의 최근 지시 > 브리프 > 확정 Figma 시안 > 시각 레퍼런스 > 외부 가이드.

## 토큰

- 서체: `"Helvetica Neue", Helvetica, Arial, Pretendard, sans-serif`. 세리프 사용 안 함
- 글자: 최소 14px, 한글 제목 최대 40px
- 바탕 stone-50, 글자 stone-900 / stone-600 / stone-500. stone-400 이하 글자 금지
- UI 강조: 라임 `#B2EB7F` 한 색. 바탕 전용, 위 글자는 stone-900
- 블루 `#3461AC`, 퍼플 `#775CA4`, 다크 `#292333`, 토프 `#CEC3B8`은 스티커·룩북 그래픽 안에서만 사용
- 모서리 0, 그림자 금지
- 그리드: 390px 기준 2열, 1440px 4열, 간격 2px, 카드 2:3. 320px까지 확인

## 금지

- 회색 아웃라인. 입력칸은 stone-900 아래 선, 초점 표시는 stone-900 2px만 허용
- 그라데이션 (스티커 그래픽 자체는 제외)
- 빨간 가격, 할인 배지, 배너, 긴 이미지 상세
- 원가·마진, 강의 문장 원문, 삭제된 이름 "명물" 노출
- 가짜 수치, 진행률 막대
- 한글 라벨 대문자 처리 흉내, 제목 위 작은 라벨, 가운뎃점 메타, 글자 뒤 `→`. 상품명의 영문 대문자는 브랜드 규칙이므로 유지

## 강조

- 보여줄 강한 요소는 전체 화면 메뉴 하나. 나머지는 절제함
- 카드 베일은 `/shop` 카드에서 첫 등장 1회만 실행. 주문·입금 화면에는 쓰지 않음
- `prefers-reduced-motion`이면 베일과 와이프를 끄고 바로 표시함

## 레퍼런스

- 구조·시각: https://satoshinakamoto.cloud/ , https://satoshinakamoto.cloud/what-if-it-all-works-out-fw26
- 구조: https://www.massimodutti.com/kr/ (봇 차단. 사용자 캡처 기준)
- 카드 베일: https://www.plus-ex.com/experience
- 정체성: `~/Downloads/midterm_1017_v2.pdf`

## 코드

- Tailwind만 사용하고 컴포넌트 키트는 넣지 않음. 모션은 CSS
- 상품 이미지와 사진 위 글자색(밝음·어두움)은 데이터로 둠. 룩북 교체 시 코드를 고치지 않기 위함
