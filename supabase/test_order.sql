-- 시드, create_order, link_deposit 테스트. test_match.sql과 같은 방식이며 끝에서 rollback함. seed.sql 적용 후 실행.
begin;

create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FAIL: %', label; end if;
  perform set_config('test.passed', (coalesce(nullif(current_setting('test.passed', true), ''), '0')::int + 1)::text, true);
end $$;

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

create function pg_temp.ord(p_amount int, p_phone text default '01012345678', p_fulfillment text default 'delivery') returns jsonb language sql as $$
  select jsonb_build_object(
    'order_no', gen_random_uuid()::text, 'view_token', gen_random_uuid()::text,
    'customer_name', '김철수', 'name_normalized', '김철수', 'phone', p_phone, 'email', 't@example.com',
    'fulfillment', p_fulfillment,
    'address', case when p_fulfillment = 'delivery' then '서울' end,
    'zipcode', case when p_fulfillment = 'delivery' then '00000' end,
    'subtotal', p_amount + 10 - case when p_fulfillment = 'delivery' then 3000 else 0 end,
    'shipping_fee', case when p_fulfillment = 'delivery' then 3000 else 0 end,
    'unique_discount', 10, 'amount_due', p_amount, 'expires_at', now() + interval '24 hours');
$$;

create function pg_temp.lines() returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('bundle_id', null, 'label', '건명원 스티커', 'qty', 2, 'unit_price', 2500,
    'items', jsonb_build_array(jsonb_build_object('variant_id', v.id, 'qty', 2))))
  from variants v join products p on p.id = v.product_id where p.slug = 'geonmyeongwon-sticker';
$$;

do $$
declare o uuid; o2 uuid; d uuid; r record; m int; v_lines jsonb := pg_temp.lines();
begin
  -- 시드: 묶음가와 낱개 합계가 04 문서와 일치
  for r in select * from (values
    ('AUDIT', 8500, 8000), ('ELECTIVE', 58500, 56000), ('MAJOR', 74500, 73000), ('MAJOR_JACKET', 84500, 83000),
    ('MINOR', 70500, 68000), ('MINOR_JACKET', 80500, 78000), ('FULL_CREDIT', 140500, 138000)) as x(code, total, price)
  loop
    select sum(p) into m from (
      select min(v.price) p from bundle_slots s join bundles b on b.id = s.bundle_id join variants v on v.product_id = s.product_id
      where b.code = r.code group by s.product_id) q;
    perform pg_temp.ok(m = r.total, '시드 ' || r.code || ' 낱개 합계');
    perform pg_temp.ok((select price from bundles where code = r.code) = r.price, '시드 ' || r.code || ' 묶음가');
  end loop;
  perform pg_temp.ok((select count(*) from products) = 8, '시드 상품 8종');
  perform pg_temp.ok((select count(*) from bundles) = 7, '시드 묶음 7행');
  perform pg_temp.ok(not exists (
    select 1 from bundle_slots s join bundles b on b.id = s.bundle_id join products p on p.id = s.product_id
    where p.slug = 'rebellion-bumper-sticker' and b.code <> 'AUDIT'), '시드 범퍼 스티커는 AUDIT에만');

  -- create_order
  o := create_order(pg_temp.ord(20010), v_lines);
  perform pg_temp.ok((select status from orders where id = o) = 'pending', '주문 생성은 pending');
  perform pg_temp.ok((select count(*) from order_lines where order_id = o) = 1, '주문 줄 저장');
  perform pg_temp.ok((select sum(i.qty) from order_items i join order_lines l on l.id = i.line_id where l.order_id = o) = 2, '실물 수량 저장');

  o2 := create_order(pg_temp.ord(20020, '01099990001', 'pickup'), v_lines);
  perform pg_temp.ok((select address is null and shipping_fee = 0 from orders where id = o2), '현장 수령 주문 저장');

  perform pg_temp.err(format($q$select create_order(pg_temp.ord(20010, '01099990002'), %L::jsonb)$q$, v_lines), '23505', '대기 주문과 같은 금액 거부');

  -- 96시간 격리: 만료, 취소, 입금 완료 뒤에도 같은 금액을 재사용하지 않음
  update orders set status = 'expired' where id = o;
  perform pg_temp.err(format($q$select create_order(pg_temp.ord(20010, '01099990003'), %L::jsonb)$q$, v_lines), '23505', '만료 주문 금액 96시간 격리');
  update orders set created_at = now() - interval '97 hours' where id = o;
  perform pg_temp.ok(create_order(pg_temp.ord(20010, '01099990003'), v_lines) is not null, '96시간이 지나면 금액 재사용 가능');

  -- 번호당 3건
  perform create_order(pg_temp.ord(20030, '01055550000'), v_lines);
  perform create_order(pg_temp.ord(20040, '01055550000'), v_lines);
  perform create_order(pg_temp.ord(20050, '01055550000'), v_lines);
  perform pg_temp.err(format($q$select create_order(pg_temp.ord(20060, '01055550000'), %L::jsonb)$q$, v_lines), 'GS001', '번호당 대기 주문 3건 초과 거부');
  perform pg_temp.ok((select count(*) from orders where amount_due = 20060) = 0, '거부된 주문은 남지 않음');
  update orders set expires_at = now() - interval '1 minute' where amount_due = 20030;
  perform pg_temp.ok(create_order(pg_temp.ord(20060, '01055550000'), v_lines) is not null, '기한 지난 대기 주문은 3건에 세지 않음');

  -- 잘못된 줄은 주문 전체를 되돌림
  perform pg_temp.err($q$select create_order(pg_temp.ord(20070, '01055550001'), '[{"bundle_id":null,"label":"x","qty":0,"unit_price":1,"items":[]}]'::jsonb)$q$, '23514', '수량 0 줄 거부');
  perform pg_temp.ok((select count(*) from orders where amount_due = 20070) = 0, '줄 저장 실패 시 주문도 없음');

  -- 생성부터 입금 확인까지
  o := create_order(pg_temp.ord(20080, '01055550002'), v_lines);
  insert into deposits (source_hash, raw_text, amount, name_normalized, received_at) values ('e2e', '문자', 20080, '김철수', now()) returning id into d;
  perform pg_temp.ok(match_deposit(d) = 'exact', '종단 생성 후 입금 매칭');
  perform pg_temp.ok((select status from orders where id = o) = 'paid', '종단 paid');

  -- link_deposit
  o := create_order(pg_temp.ord(20110, '01055550003'), v_lines);
  update orders set status = 'expired' where id = o;
  insert into deposits (source_hash, raw_text, amount) values ('l1', '문자', 20110) returning id into d;
  perform link_deposit(o, d);
  perform pg_temp.ok((select status from orders where id = o) = 'paid', '연결 expired -> paid');
  perform pg_temp.ok((select match_result = 'manual' and matched_order_id = o and processed_at is not null from deposits where id = d), '연결 기록 manual');
  perform pg_temp.err(format($q$select link_deposit(%L, %L)$q$, o, d), 'GS003', '연결 이미 paid인 주문 거부');

  o2 := create_order(pg_temp.ord(20120, '01055550004'), v_lines);
  perform pg_temp.err(format($q$select link_deposit(%L, %L)$q$, o2, d), 'GS002', '연결 다른 주문의 입금 거부');
  insert into deposits (source_hash, raw_text, amount) values ('l2', '문자', 20000) returning id into d;
  perform pg_temp.err(format($q$select link_deposit(%L, %L)$q$, o2, d), 'GS004', '연결 금액 불일치 거부');
  perform link_deposit(o2, d, true);
  perform pg_temp.ok((select status from orders where id = o2) = 'paid', '연결 금액 불일치는 강제로만 허용');

  o := create_order(pg_temp.ord(20130, '01055550005'), v_lines);
  update orders set status = 'cancelled' where id = o;
  insert into deposits (source_hash, raw_text, amount) values ('l3', '문자', 20130) returning id into d;
  perform pg_temp.err(format($q$select link_deposit(%L, %L)$q$, o, d), 'GS003', '연결 취소 주문 거부');

  -- 회원 주문: user_id 저장, 탈퇴해도 주문은 남음
  insert into auth.users (id) values ('00000000-0000-4000-8000-000000000001');
  o := create_order(pg_temp.ord(20210, '01055550006') || '{"user_id":"00000000-0000-4000-8000-000000000001"}'::jsonb, v_lines);
  perform pg_temp.ok((select user_id = '00000000-0000-4000-8000-000000000001' from orders where id = o), '회원 주문 user_id 저장');
  o2 := create_order(pg_temp.ord(20220, '01055550006'), v_lines);
  perform pg_temp.ok((select user_id is null from orders where id = o2), '비회원 주문 user_id 없음');
  delete from auth.users where id = '00000000-0000-4000-8000-000000000001';
  perform pg_temp.ok((select user_id is null from orders where id = o), '탈퇴해도 주문 기록 유지');

  -- 비회원 주문 조회
  o := create_order(pg_temp.ord(20310, '01012349876'), v_lines);
  update orders set order_no = 'LOOKUP-1' where id = o;
  perform pg_temp.ok(lookup_order('LOOKUP-1', '9876') = (select view_token from orders where id = o), '조회 맞으면 토큰');
  perform pg_temp.ok(lookup_order('LOOKUP-1', '0000') is null, '조회 틀리면 null');
  perform pg_temp.ok(lookup_order('NOPE', '9876') is null, '조회 없는 주문 null');
  perform pg_temp.ok((select lookup_failures = 1 from orders where id = o), '조회 실패 횟수 기록');
  perform lookup_order('LOOKUP-1', '9876');
  perform pg_temp.ok((select lookup_failures = 0 from orders where id = o), '조회 성공하면 실패 횟수 초기화');
  for m in 1..5 loop perform lookup_order('LOOKUP-1', '0000'); end loop;
  perform pg_temp.ok(lookup_order('LOOKUP-1', '9876') is null, '조회 5번 틀리면 맞아도 잠금');
  update orders set lookup_locked_until = now() - interval '1 minute' where id = o;
  perform pg_temp.ok(lookup_order('LOOKUP-1', '9876') is not null, '조회 잠금 시간이 지나면 다시 가능');

  -- 속도 제한
  perform pg_temp.ok(hit_rate_limit('t:a', 2, 600), '속도 제한 1번째 통과');
  perform pg_temp.ok(hit_rate_limit('t:a', 2, 600), '속도 제한 2번째 통과');
  perform pg_temp.ok(not hit_rate_limit('t:a', 2, 600), '속도 제한 초과 거부');
  perform pg_temp.ok(hit_rate_limit('t:b', 2, 600), '속도 제한 키별로 따로 셈');
  update rate_limits set window_start = window_start - interval '1 hour' where key = 't:a';
  perform pg_temp.ok(hit_rate_limit('t:a', 2, 600), '속도 제한 창이 지나면 다시 통과');
  update rate_limits set window_start = now() - interval '3 days' where key = 't:b';
  perform hit_rate_limit('t:c', 2, 600);
  perform pg_temp.ok(not exists (select 1 from rate_limits where key = 't:b'), '오래된 카운터 삭제');

  -- 권한
  perform pg_temp.err($q$set local role anon; select hit_rate_limit('a', 1, 60)$q$, '42501', '권한 anon 속도 제한 함수 거부');
  perform pg_temp.err($q$set local role anon; select * from rate_limits$q$, '42501', '권한 anon 카운터 직접 조회 거부');
  perform pg_temp.err($q$set local role anon; select lookup_order('a', 'b')$q$, '42501', '권한 anon 조회 함수 거부');
  perform pg_temp.err($q$set local role anon; select create_order('{}'::jsonb, '[]'::jsonb)$q$, '42501', '권한 anon 주문 함수 거부');
  perform pg_temp.err($q$set local role anon; select link_deposit(gen_random_uuid(), gen_random_uuid())$q$, '42501', '권한 anon 연결 함수 거부');
  perform pg_temp.err($q$set local role anon; select * from products$q$, '42501', '권한 anon 상품 직접 조회 거부');
end $$;

select 'PASS: ' || current_setting('test.passed') || ' checks' as result;

rollback;
