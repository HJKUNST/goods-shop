-- match_deposit, 상태 전이, 제약, 권한 테스트.
-- 로컬: npm run test:db. Supabase: SQL 편집기에서 그대로 실행 가능. 끝에서 rollback하므로 데이터가 남지 않음.
-- 실패하면 FAIL 메시지와 함께 예외로 중단됨. 끝까지 가면 PASS 줄이 출력됨.

begin;

create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FAIL: %', label; end if;
  perform set_config('test.passed', (coalesce(nullif(current_setting('test.passed', true), ''), '0')::int + 1)::text, true);
end $$;

-- 입금액을 지정해 주문을 만듦. 배송비 3,000원, 할인 10원 고정
create function pg_temp.mk_order(p_name text, p_amount int, p_status order_status default 'pending',
                                 p_expires timestamptz default now() + interval '24 hours')
returns uuid language sql as $$
  insert into orders (order_no, view_token, customer_name, name_normalized, phone, email, address, zipcode,
                      subtotal, shipping_fee, unique_discount, amount_due, status, expires_at)
  values (gen_random_uuid()::text, gen_random_uuid()::text, p_name, p_name, '01000000000', 't@example.com',
          '주소', '00000', p_amount - 3000 + 10, 3000, 10, p_amount, p_status, p_expires)
  returning id;
$$;

create function pg_temp.mk_dep(p_amount int, p_name text, p_received timestamptz default now())
returns uuid language sql as $$
  insert into deposits (source_hash, raw_text, amount, depositor_name, name_normalized, received_at)
  values (gen_random_uuid()::text, '문자', p_amount, p_name, p_name, p_received)
  returning id;
$$;

create function pg_temp.st(p_id uuid) returns order_status language sql as $$ select status from orders where id = p_id $$;
create function pg_temp.mismatch(p_id uuid) returns boolean language sql as $$ select depositor_mismatch from orders where id = p_id $$;
create function pg_temp.dep_order(p_id uuid) returns uuid language sql as $$ select matched_order_id from deposits where id = p_id $$;

-- sql이 sqlstate 오류로 실패해야 통과
create function pg_temp.err(p_sql text, p_state text, label text) returns void language plpgsql as $$
declare v text;
begin
  begin
    execute p_sql;
  exception when others then
    get stacked diagnostics v = returned_sqlstate;
    perform pg_temp.ok(v = p_state, label || ' (sqlstate ' || v || ')');
    return;
  end;
  raise exception 'FAIL: % (오류 없이 실행됨)', label;
end $$;

do $$
declare o uuid; o2 uuid; d uuid; d2 uuid; r text;
begin
  -- 규칙 1
  o := pg_temp.mk_order('김철수', 10010); d := pg_temp.mk_dep(10010, '김철수');
  r := match_deposit(d);
  perform pg_temp.ok(r = 'exact', '1 이름 일치는 exact');
  perform pg_temp.ok(pg_temp.st(o) = 'paid', '1 주문 paid');
  perform pg_temp.ok(pg_temp.mismatch(o) = false, '1 mismatch 없음');
  perform pg_temp.ok(pg_temp.dep_order(d) = o, '1 입금과 주문 연결');
  perform pg_temp.ok((select paid_at is not null from orders where id = o), '1 paid_at 기록');

  o := pg_temp.mk_order('김철수', 10020); d := pg_temp.mk_dep(10020, '김철');
  perform pg_temp.ok(match_deposit(d) = 'exact', '1 문자의 이름이 잘려도 앞부분 일치면 exact');

  o := pg_temp.mk_order('김철', 10030); d := pg_temp.mk_dep(10030, '김철수');
  perform pg_temp.ok(match_deposit(d) = 'exact', '1 주문 이름이 더 짧아도 앞부분 일치면 exact');

  o := pg_temp.mk_order('김철수', 10040, 'pending', now() - interval '1 hour'); d := pg_temp.mk_dep(10040, '김철수');
  perform pg_temp.ok(match_deposit(d) = 'exact', '1 크론 전 기한 경과 pending도 확정');
  perform pg_temp.ok(pg_temp.st(o) = 'paid', '1 크론 전 기한 경과 pending은 paid');

  -- 규칙 2
  o := pg_temp.mk_order('김철수', 10110); d := pg_temp.mk_dep(10110, '이영희');
  perform pg_temp.ok(match_deposit(d) = 'amount_only', '2 이름 불일치는 amount_only');
  perform pg_temp.ok(pg_temp.st(o) = 'paid', '2 주문 paid');
  perform pg_temp.ok(pg_temp.mismatch(o) = true, '2 mismatch 표시');

  o := pg_temp.mk_order('김철수', 10120); d := pg_temp.mk_dep(10120, '');
  perform pg_temp.ok(match_deposit(d) = 'amount_only', '2 빈 입금자명은 불일치');
  perform pg_temp.ok(pg_temp.mismatch(o) = true, '2 빈 입금자명 mismatch');

  o := pg_temp.mk_order('김철수', 10130); d := pg_temp.mk_dep(10130, null);
  perform pg_temp.ok(match_deposit(d) = 'amount_only', '2 입금자명 null은 불일치');

  -- 규칙 3
  o := pg_temp.mk_order('김철수', 10210, 'expired', now() - interval '71 hours'); d := pg_temp.mk_dep(10210, '김철수');
  perform pg_temp.ok(match_deposit(d) = 'late_expired', '3 72시간 내 늦은 입금');
  perform pg_temp.ok(pg_temp.st(o) = 'needs_review', '3 주문 needs_review');
  perform pg_temp.ok(pg_temp.dep_order(d) = o, '3 입금과 주문 연결');
  perform pg_temp.ok((select paid_at is null from orders where id = o), '3 자동 확정하지 않음');

  d2 := pg_temp.mk_dep(10210, '김철수');
  perform pg_temp.ok(match_deposit(d2) = 'unmatched', '3 needs_review 주문에 또 입금되면 확인 큐');
  perform pg_temp.ok(pg_temp.dep_order(d2) is null, '3 두 번째 입금은 연결하지 않음');

  o := pg_temp.mk_order('김철수', 10220, 'expired', now() - interval '73 hours'); d := pg_temp.mk_dep(10220, '김철수');
  perform pg_temp.ok(match_deposit(d) = 'unmatched', '3 72시간을 넘으면 unmatched');
  perform pg_temp.ok(pg_temp.st(o) = 'expired', '3 72시간 초과 주문은 그대로');

  o := pg_temp.mk_order('김철수', 10230, 'expired', now() - interval '1 hour');
  o2 := pg_temp.mk_order('이영희', 10230, 'expired', now() - interval '2 hours');
  d := pg_temp.mk_dep(10230, '박민수');
  perform pg_temp.ok(match_deposit(d) = 'unmatched', '3 후보가 둘이고 이름 일치가 없으면 고르지 않음');
  perform pg_temp.ok(pg_temp.st(o) = 'expired' and pg_temp.st(o2) = 'expired', '3 후보 둘 다 그대로');

  -- 규칙 4
  d := pg_temp.mk_dep(99990, '김철수');
  perform pg_temp.ok(match_deposit(d) = 'unmatched', '4 일치 주문 없음');

  o := pg_temp.mk_order('김철수', 10310); d := pg_temp.mk_dep(10300, '김철수');
  perform pg_temp.ok(match_deposit(d) = 'unmatched', '4 부분 입금');
  perform pg_temp.ok(pg_temp.st(o) = 'pending', '4 부분 입금 주문은 pending 유지');
  d := pg_temp.mk_dep(10320, '김철수');
  perform pg_temp.ok(match_deposit(d) = 'unmatched', '4 초과 입금');

  o := pg_temp.mk_order('김철수', 10330, 'paid'); d := pg_temp.mk_dep(10330, '김철수');
  perform pg_temp.ok(match_deposit(d) = 'unmatched', '4 이미 paid인 주문의 금액');
  o := pg_temp.mk_order('김철수', 10340, 'cancelled'); d := pg_temp.mk_dep(10340, '김철수');
  perform pg_temp.ok(match_deposit(d) = 'unmatched', '4 취소 주문의 금액');
  perform pg_temp.ok(pg_temp.st(o) = 'cancelled', '4 취소 주문은 그대로');

  -- 늦은 입금 재배정: 만료된 A의 금액이 B에게 배정된 뒤 A가 입금한 경우
  -- B가 이름 불일치 입금으로 자동 확정되면 안 됨
  o := pg_temp.mk_order('이민수', 10410, 'expired', now() - interval '1 hour');
  o2 := pg_temp.mk_order('박영희', 10410);
  d := pg_temp.mk_dep(10410, '이민수');
  perform pg_temp.ok(match_deposit(d) = 'unmatched', '재배정 A의 입금은 확인 큐');
  perform pg_temp.ok(pg_temp.st(o2) = 'pending', '재배정 B는 확정되지 않음');
  perform pg_temp.ok(pg_temp.st(o) = 'expired', '재배정 A도 바뀌지 않음');
  perform pg_temp.ok(pg_temp.dep_order(d) is null, '재배정 입금은 연결하지 않음');

  d := pg_temp.mk_dep(10410, '박영희');
  perform pg_temp.ok(match_deposit(d) = 'exact', '재배정 B 본인 이름의 입금은 확정');
  perform pg_temp.ok(pg_temp.st(o2) = 'paid', '재배정 B paid');

  o := pg_temp.mk_order('이민수', 10420, 'expired', now() - interval '73 hours');
  o2 := pg_temp.mk_order('박영희', 10420);
  d := pg_temp.mk_dep(10420, '다른이름');
  perform pg_temp.ok(match_deposit(d) = 'amount_only', '재배정 72시간이 지난 만료 주문은 막지 않음');

  -- 같은 금액의 대기 주문이 여럿 (2026-11-02부터 고유 할인 없음)
  o := pg_temp.mk_order('김철수', 10810); o2 := pg_temp.mk_order('이영희', 10810);
  d := pg_temp.mk_dep(10810, '이영희');
  perform pg_temp.ok(match_deposit(d) = 'exact', '같은 금액 이름으로 한 건을 고름');
  perform pg_temp.ok(pg_temp.st(o2) = 'paid' and pg_temp.st(o) = 'pending', '같은 금액 고른 주문만 paid');
  perform pg_temp.ok(pg_temp.dep_order(d) = o2, '같은 금액 고른 주문과 연결');
  d := pg_temp.mk_dep(10810, '김철수');
  perform pg_temp.ok(match_deposit(d) = 'exact', '같은 금액 남은 주문도 이름으로 확정');

  o := pg_temp.mk_order('김철수', 10820); o2 := pg_temp.mk_order('이영희', 10820);
  d := pg_temp.mk_dep(10820, '박민수');
  perform pg_temp.ok(match_deposit(d) = 'unmatched', '같은 금액 이름 불일치면 확인 큐');
  perform pg_temp.ok(pg_temp.st(o) = 'pending' and pg_temp.st(o2) = 'pending', '같은 금액 이름 불일치면 둘 다 pending');

  o := pg_temp.mk_order('김철수', 10830); o2 := pg_temp.mk_order('김철수', 10830);
  d := pg_temp.mk_dep(10830, '김철수');
  perform pg_temp.ok(match_deposit(d) = 'unmatched', '같은 금액 같은 이름 둘이면 확인 큐');
  perform pg_temp.ok(pg_temp.dep_order(d) is null, '같은 금액 같은 이름은 연결하지 않음');

  o := pg_temp.mk_order('김철수', 10840); o2 := pg_temp.mk_order('김철', 10840);
  d := pg_temp.mk_dep(10840, '김철');
  perform pg_temp.ok(match_deposit(d) = 'unmatched', '같은 금액 앞부분 일치가 둘이면 확인 큐');

  o := pg_temp.mk_order('김철수', 10850, 'expired', now() - interval '1 hour');
  o2 := pg_temp.mk_order('이영희', 10850, 'expired', now() - interval '2 hours');
  d := pg_temp.mk_dep(10850, '이영희');
  perform pg_temp.ok(match_deposit(d) = 'late_expired', '같은 금액 만료 주문 둘 중 이름 일치를 고름');
  perform pg_temp.ok(pg_temp.st(o2) = 'needs_review' and pg_temp.st(o) = 'expired', '같은 금액 이름 일치 만료 주문만 needs_review');

  -- 멱등성
  o := pg_temp.mk_order('김철수', 10510); d := pg_temp.mk_dep(10510, '이영희');
  perform match_deposit(d);
  perform pg_temp.ok(match_deposit(d) = 'amount_only', '멱등 재실행은 같은 결과');
  d := pg_temp.mk_dep(10520, '김철수');
  perform pg_temp.ok(match_deposit(d) = 'unmatched', '멱등 처음에는 일치 없음');
  o := pg_temp.mk_order('김철수', 10520);
  perform pg_temp.ok(match_deposit(d) = 'unmatched', '멱등 나중에 생긴 주문에 소급 확정하지 않음');
  perform pg_temp.ok(pg_temp.st(o) = 'pending', '멱등 나중에 생긴 주문은 pending');

  insert into deposits (source_hash, raw_text, amount) values ('dup', '문자', 10530);
  perform pg_temp.err($q$insert into deposits (source_hash, raw_text, amount) values ('dup', '문자', 10530)$q$, '23505', '멱등 같은 문자 중복 저장 거부');

  -- 파싱 실패
  insert into deposits (source_hash, raw_text) values ('bad', '읽을 수 없는 문자') returning id into d;
  perform pg_temp.ok(match_deposit(d) = 'parse_failed', '파싱 실패 저장 후 parse_failed');
  perform pg_temp.ok((select raw_text = '읽을 수 없는 문자' from deposits where id = d), '파싱 실패 원문 보존');
  perform pg_temp.err($q$select match_deposit(gen_random_uuid())$q$, 'P0002', '없는 입금 id');

  -- 상태 전이
  o := pg_temp.mk_order('a', 10610);
  perform pg_temp.err(format($q$update orders set status='refunded' where id=%L$q$, o), 'P0001', '전이 pending -> refunded 거부');
  perform pg_temp.err(format($q$update orders set status='needs_review' where id=%L$q$, o), 'P0001', '전이 pending -> needs_review 거부');
  update orders set status = 'cancelled' where id = o;
  perform pg_temp.ok(pg_temp.st(o) = 'cancelled', '전이 pending -> cancelled 허용');
  perform pg_temp.err(format($q$update orders set status='pending' where id=%L$q$, o), 'P0001', '전이 cancelled -> pending 거부');

  o := pg_temp.mk_order('a', 10620, 'expired');
  perform pg_temp.err(format($q$update orders set status='pending' where id=%L$q$, o), 'P0001', '전이 expired -> pending 거부');
  update orders set status = 'paid' where id = o;
  perform pg_temp.ok(pg_temp.st(o) = 'paid', '전이 expired -> paid 허용');
  perform pg_temp.err(format($q$update orders set status='pending' where id=%L$q$, o), 'P0001', '전이 paid -> pending 거부');
  update orders set status = 'refunded' where id = o;
  perform pg_temp.err(format($q$update orders set status='paid' where id=%L$q$, o), 'P0001', '전이 refunded -> paid 거부');

  o := pg_temp.mk_order('a', 10630, 'needs_review');
  update orders set status = 'cancelled' where id = o;
  perform pg_temp.ok(pg_temp.st(o) = 'cancelled', '전이 needs_review -> cancelled 허용');

  -- 제약
  o := pg_temp.mk_order('a', 10710); o2 := pg_temp.mk_order('b', 10710);
  perform pg_temp.ok(pg_temp.st(o2) = 'pending', '제약 대기 주문 금액 중복 허용');

  perform pg_temp.err($q$insert into orders (order_no, view_token, customer_name, name_normalized, phone, email, fulfillment, subtotal, shipping_fee, unique_discount, amount_due, expires_at)
    values ('n1','v1','a','a','0','e','delivery',10000,3000,10,12990,now())$q$, '23514', '제약 택배는 주소 필수');
  insert into orders (order_no, view_token, customer_name, name_normalized, phone, email, fulfillment, subtotal, shipping_fee, unique_discount, amount_due, expires_at)
    values ('n2','v2','a','a','0','e','pickup',20000,0,10,19990,now());
  perform pg_temp.ok((select shipping_fee = 0 and address is null from orders where order_no = 'n2'), '제약 현장 수령은 주소 없이 저장');
  perform pg_temp.err($q$insert into orders (order_no, view_token, customer_name, name_normalized, phone, email, fulfillment, subtotal, shipping_fee, unique_discount, amount_due, expires_at)
    values ('n3','v3','a','a','0','e','pickup',20000,3000,10,22990,now())$q$, '23514', '제약 현장 수령은 배송비 0원');
  perform pg_temp.err($q$insert into orders (order_no, view_token, customer_name, name_normalized, phone, email, address, zipcode, subtotal, shipping_fee, unique_discount, amount_due, expires_at)
    values ('n4','v4','a','a','0','e','x','00000',10000,3000,10,13000,now())$q$, '23514', '제약 금액 합계 불일치 거부');
  perform pg_temp.err($q$insert into orders (order_no, view_token, customer_name, name_normalized, phone, email, address, zipcode, subtotal, shipping_fee, unique_discount, amount_due, expires_at)
    values ('n5','v5','a','a','0','e','x','00000',10000,3000,1000,12000,now())$q$, '23514', '제약 할인 범위 밖 거부');

  -- 권한
  perform pg_temp.ok((select count(*) = 9 and bool_and(relrowsecurity) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'), '권한 테이블 9개 모두 RLS 켜짐');
  perform pg_temp.err($q$set local role anon; select * from orders$q$, '42501', '권한 anon 주문 조회 거부');
  perform pg_temp.err($q$set local role anon; select * from deposits$q$, '42501', '권한 anon 입금 조회 거부');
  perform pg_temp.err($q$set local role authenticated; select * from orders$q$, '42501', '권한 authenticated 주문 조회 거부');
  perform pg_temp.err($q$set local role anon; select match_deposit(gen_random_uuid())$q$, '42501', '권한 anon 매칭 실행 거부');
  perform pg_temp.err($q$set local role authenticated; select match_deposit(gen_random_uuid())$q$, '42501', '권한 authenticated 매칭 실행 거부');
  -- service_role은 권한은 통과하고 없는 id 오류까지 도달해야 함
  perform pg_temp.err($q$set local role service_role; select match_deposit(gen_random_uuid())$q$, 'P0002', '권한 service_role 매칭 실행 허용');
end $$;

select 'PASS: ' || current_setting('test.passed') || ' checks' as result;

rollback;
