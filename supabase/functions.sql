-- 입금 매칭. 금액과 입금자명을 함께 봄 (2026-11-02부터 고유 할인 없음, 같은 금액의 대기 주문이 여럿일 수 있음)
--
-- 1. 금액이 같은 대기 주문 중 이름 일치가 정확히 1건       -> paid, exact
-- 2. 이름 일치는 없고 금액이 같은 대기 주문이 1건뿐       -> paid + depositor_mismatch, amount_only
--    단, 72시간 안에 만료된 같은 금액 주문이 있으면 그 주문의 늦은 입금일 수 있어 확정하지 않음 -> unmatched
-- 3. 금액이 같은 대기 주문 없음 + 72시간 내 만료 주문 중 이름 일치 1건 (없으면 만료 주문 자체가 1건) -> needs_review, late_expired
-- 4. 그 외 (이름 일치 2건 이상, 이름 불일치인데 대기 주문 2건 이상 등) -> unmatched (확인 큐)
-- 금액을 읽지 못한 문자                        -> parse_failed
--
-- 크론이 아직 돌지 않아 기한이 지난 pending 주문도 1, 2로 처리함. 금액이 회수되기 전이라 대상이 하나임.

-- 은행 문자는 입금자명을 앞 몇 글자만 줄 수 있어 짧은 쪽 길이만큼 앞부분을 비교함. 빈 이름은 불일치임.
create function deposit_name_matches(a text, b text) returns boolean
language sql
immutable
set search_path = public
as $$
  select coalesce(a, '') <> '' and coalesce(b, '') <> ''
     and left(a, least(length(a), length(b))) = left(b, least(length(a), length(b)));
$$;

create function match_deposit(p_deposit_id uuid) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  d deposits;
  v_received timestamptz;
  v_late uuid[];
  v_late_named uuid[];
  v_pending uuid[];
  v_named uuid[];
  v_result text := 'unmatched';
  v_order_id uuid;
begin
  -- 같은 입금을 동시에 처리하지 않도록 잠금
  select * into d from deposits where id = p_deposit_id for update;
  if not found then
    raise exception 'deposit % not found', p_deposit_id using errcode = 'P0002';
  end if;
  if d.processed_at is not null then
    return d.match_result;
  end if;

  if d.amount is null then
    v_result := 'parse_failed';
  else
    v_received := coalesce(d.received_at, d.created_at);

    select array_agg(id) into v_late from (
      select id from orders
      where status = 'expired'
        and amount_due = d.amount
        and expires_at >= v_received - interval '72 hours'
      for update
    ) s;

    select array_agg(id) into v_pending from (
      select id from orders where status = 'pending' and amount_due = d.amount for update
    ) s;
    select array_agg(id) into v_named from orders
    where id = any(v_pending) and deposit_name_matches(name_normalized, d.name_normalized);

    if cardinality(v_named) = 1 then
      v_result := 'exact';
      v_order_id := v_named[1];
    elsif v_named is null and cardinality(v_pending) = 1 and v_late is null then
      v_result := 'amount_only';
      v_order_id := v_pending[1];
    end if;

    if v_order_id is not null then
      update orders
      set status = 'paid', paid_at = now(), depositor_mismatch = (v_result = 'amount_only')
      where id = v_order_id;
    elsif v_pending is null then
      select array_agg(id) into v_late_named from orders
      where id = any(v_late) and deposit_name_matches(name_normalized, d.name_normalized);
      v_order_id := case when cardinality(v_late_named) = 1 then v_late_named[1]
                         when cardinality(v_late) = 1 then v_late[1] end;
      if v_order_id is not null then
        update orders set status = 'needs_review' where id = v_order_id;
        v_result := 'late_expired';
      end if;
    end if;
  end if;

  update deposits
  set match_result = v_result, matched_order_id = v_order_id, processed_at = now()
  where id = d.id;

  return v_result;
end;
$$;

revoke all on function deposit_name_matches(text, text) from public, anon, authenticated;
revoke all on function match_deposit(uuid) from public, anon, authenticated;
grant execute on function match_deposit(uuid) to service_role;

-- 주문 생성. 금액은 라우트가 서버에서 계산해 넘김.
-- 23505: 주문번호 겹침. 라우트가 새 번호로 재시도함
-- GS001: 휴대폰 번호당 대기 주문 3건 초과
create function create_order(p_order jsonb, p_lines jsonb) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_line_id uuid;
  v_line jsonb;
  v_phone text := p_order->>'phone';
  v_amount int := (p_order->>'amount_due')::int;
begin
  -- 같은 번호의 동시 주문이 제한을 넘지 않도록 번호별로 직렬화함
  perform pg_advisory_xact_lock(hashtextextended(v_phone, 0));

  if (select count(*) from orders where phone = v_phone and status = 'pending' and expires_at > now()) >= 3 then
    raise exception 'too many pending orders' using errcode = 'GS001';
  end if;

  insert into orders (
    user_id, order_no, view_token, customer_name, name_normalized, phone, email, fulfillment, address, zipcode,
    subtotal, shipping_fee, unique_discount, amount_due, wants_escrow, cash_receipt_no, expires_at
  ) values (
    (p_order->>'user_id')::uuid, p_order->>'order_no', p_order->>'view_token', p_order->>'customer_name', p_order->>'name_normalized',
    v_phone, p_order->>'email', p_order->>'fulfillment', p_order->>'address', p_order->>'zipcode',
    (p_order->>'subtotal')::int, (p_order->>'shipping_fee')::int, (p_order->>'unique_discount')::int, v_amount,
    coalesce((p_order->>'wants_escrow')::boolean, false), nullif(p_order->>'cash_receipt_no', ''),
    (p_order->>'expires_at')::timestamptz
  ) returning id into v_id;

  for v_line in select * from jsonb_array_elements(p_lines) loop
    insert into order_lines (order_id, bundle_id, label, qty, unit_price)
    values (v_id, (v_line->>'bundle_id')::uuid, v_line->>'label', (v_line->>'qty')::int, (v_line->>'unit_price')::int)
    returning id into v_line_id;

    insert into order_items (line_id, variant_id, qty)
    select v_line_id, (i->>'variant_id')::uuid, (i->>'qty')::int
    from jsonb_array_elements(v_line->'items') as i;
  end loop;

  return v_id;
end;
$$;

-- 관리자의 입금 연결. 금액이 다르면 p_force일 때만 허용함
-- GS002: 다른 주문에 연결된 입금, GS003: 확정할 수 없는 주문 상태, GS004: 금액 불일치
create function link_deposit(p_order_id uuid, p_deposit_id uuid, p_force boolean default false) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  d deposits;
  o orders;
begin
  select * into d from deposits where id = p_deposit_id for update;
  if not found then raise exception 'deposit not found' using errcode = 'P0002'; end if;
  select * into o from orders where id = p_order_id for update;
  if not found then raise exception 'order not found' using errcode = 'P0002'; end if;

  if d.matched_order_id is not null and d.matched_order_id <> o.id then
    raise exception 'deposit linked to another order' using errcode = 'GS002';
  end if;
  if o.status not in ('pending', 'expired', 'needs_review') then
    raise exception 'order status % cannot be confirmed', o.status using errcode = 'GS003';
  end if;
  if d.amount is distinct from o.amount_due and not p_force then
    raise exception 'amount mismatch' using errcode = 'GS004';
  end if;

  update orders set status = 'paid', paid_at = now() where id = o.id;
  update deposits
  set match_result = 'manual', matched_order_id = o.id, processed_at = coalesce(processed_at, now())
  where id = d.id;
end;
$$;

-- 비회원 주문 조회. 맞으면 입금 안내 토큰을 돌려줌. 없는 주문과 틀린 번호를 구분하지 않음.
-- 주문별로 5번 틀리면 1시간 잠금. 실패 횟수를 저장해야 하므로 예외 대신 null을 돌려줌
create function lookup_order(p_order_no text, p_phone_last4 text) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  o orders;
begin
  select * into o from orders where order_no = p_order_no for update;
  if not found or o.lookup_locked_until > now() then
    return null;
  end if;

  if right(o.phone, 4) = p_phone_last4 then
    update orders set lookup_failures = 0, lookup_locked_until = null where id = o.id;
    return o.view_token;
  end if;

  update orders
  set lookup_failures = case when o.lookup_failures >= 4 then 0 else o.lookup_failures + 1 end,
      lookup_locked_until = case when o.lookup_failures >= 4 then now() + interval '1 hour' end
  where id = o.id;
  return null;
end;
$$;

revoke all on function create_order(jsonb, jsonb) from public, anon, authenticated;
revoke all on function lookup_order(text, text) from public, anon, authenticated;
grant execute on function lookup_order(text, text) to service_role;
revoke all on function link_deposit(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function create_order(jsonb, jsonb) to service_role;
grant execute on function link_deposit(uuid, uuid, boolean) to service_role;

-- 고정 창 카운터. 한도 안이면 true. Workers의 메모리나 지역별 카운터로는 전체 합계를 셀 수 없어 DB에서 셈
create function hit_rate_limit(p_key text, p_limit int, p_window_seconds int) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_count int;
begin
  delete from rate_limits where window_start < now() - interval '2 days';
  insert into rate_limits (key, window_start) values (p_key, v_window)
  on conflict (key, window_start) do update set count = rate_limits.count + 1
  returning count into v_count;
  return v_count <= p_limit;
end $$;

revoke all on function hit_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function hit_rate_limit(text, int, int) to service_role;
