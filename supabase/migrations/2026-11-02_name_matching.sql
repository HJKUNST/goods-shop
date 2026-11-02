-- 2026-11-02: 고유 할인 제거, 금액 + 입금자명 매칭으로 변경.
-- 이미 schema.sql과 functions.sql을 적용한 Supabase에서 SQL 편집기로 한 번 실행함. 새 DB는 schema.sql, functions.sql만 쓰면 됨.
begin;

drop index if exists orders_pending_amount_uniq;
alter table orders drop constraint if exists orders_unique_discount_check;
alter table orders add constraint orders_unique_discount_check check (unique_discount between 0 and 990);

create or replace function match_deposit(p_deposit_id uuid) returns text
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

create or replace function create_order(p_order jsonb, p_lines jsonb) returns uuid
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

commit;
