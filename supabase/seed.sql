-- 상품 8종 + 묶음 7행. 가격과 구성은 04_pricing_bundle_naming.md 기준.
-- [PM-4 미확정] 의류 사이즈 S, M, L, XL은 임시값임. 실제 구성이 정해지면 실데이터 입력 전에 고침.

insert into products (slug, name, name_ko, description) values
  ('lectured-by-tee', 'LECTURED BY TEE', '렉처드 바이 티', '프린트스타 14수 헤비 티. 블랙. 앞·뒤 인쇄'),
  ('geonmyeongwon-tee', '建明苑 TEE', '건명원 티', '길단 42000 기능성 티. 블랙. 앞면 인쇄'),
  ('unofficial-philosopher-cap', '(UNOFFICIAL) PHILOSOPHER CAP', '철학자(비공인) 모자', '베이직 볼캡. 베이지'),
  ('one-mind-windbreaker', 'ONE MIND WINDBREAKER', '원 마인드 바람막이', '후드 바람막이. 블랙. 앞·뒤 인쇄'),
  ('new-world-jacket', 'NEW WORLD JACKET', '뉴 월드 재킷', '랜더스 520 점퍼. 블랙. 앞·뒤·목뒤 인쇄'),
  ('human-studies-sticker-sheet', 'HUMAN STUDIES STICKER SHEET', '휴먼 스터디즈 스티커 시트', '자유형 스티커 129×183mm'),
  ('rebellion-bumper-sticker', 'REBELLION. BUMPER STICKER', '리벨리온 범퍼 스티커', '조각 스티커 177×30mm. 리무버블'),
  ('geonmyeongwon-sticker', '建明苑 STICKER', '건명원 스티커', '조각 스티커 90×36mm. 리무버블');

insert into variants (product_id, option_label, price)
select p.id, o.label, v.price
from (values
  ('lectured-by-tee', 35000, true), ('geonmyeongwon-tee', 25000, true),
  ('one-mind-windbreaker', 47000, true), ('new-world-jacket', 57000, true),
  ('unofficial-philosopher-cap', 21000, false), ('human-studies-sticker-sheet', 2500, false),
  ('rebellion-bumper-sticker', 3500, false), ('geonmyeongwon-sticker', 2500, false)
) as v(slug, price, sized)
join products p on p.slug = v.slug
cross join lateral (
  select unnest(case when v.sized then array['S', 'M', 'L', 'XL'] else array[''] end) as label
) o;

insert into bundles (code, name, name_ko, price) values
  ('AUDIT', 'AUDIT', '청강', 8000),
  ('ELECTIVE', 'ELECTIVE', '교양', 56000),
  ('MAJOR', 'MAJOR', '전공', 73000),
  ('MAJOR_JACKET', 'MAJOR', '전공 재킷 변경', 83000),
  ('MINOR', 'MINOR', '부전공', 68000),
  ('MINOR_JACKET', 'MINOR', '부전공 재킷 변경', 78000),
  ('FULL_CREDIT', 'FULL CREDIT', '전 학점', 138000);

insert into bundle_slots (bundle_id, product_id)
select b.id, p.id
from (values
  ('AUDIT', 'human-studies-sticker-sheet'), ('AUDIT', 'rebellion-bumper-sticker'), ('AUDIT', 'geonmyeongwon-sticker'),
  ('ELECTIVE', 'lectured-by-tee'), ('ELECTIVE', 'unofficial-philosopher-cap'), ('ELECTIVE', 'human-studies-sticker-sheet'),
  ('MAJOR', 'geonmyeongwon-tee'), ('MAJOR', 'one-mind-windbreaker'), ('MAJOR', 'geonmyeongwon-sticker'),
  ('MAJOR_JACKET', 'geonmyeongwon-tee'), ('MAJOR_JACKET', 'new-world-jacket'), ('MAJOR_JACKET', 'geonmyeongwon-sticker'),
  ('MINOR', 'one-mind-windbreaker'), ('MINOR', 'unofficial-philosopher-cap'), ('MINOR', 'geonmyeongwon-sticker'),
  ('MINOR_JACKET', 'new-world-jacket'), ('MINOR_JACKET', 'unofficial-philosopher-cap'), ('MINOR_JACKET', 'geonmyeongwon-sticker'),
  ('FULL_CREDIT', 'new-world-jacket'), ('FULL_CREDIT', 'lectured-by-tee'), ('FULL_CREDIT', 'geonmyeongwon-tee'),
  ('FULL_CREDIT', 'unofficial-philosopher-cap'), ('FULL_CREDIT', 'human-studies-sticker-sheet')
) as s(code, slug)
join bundles b on b.code = s.code
join products p on p.slug = s.slug;
