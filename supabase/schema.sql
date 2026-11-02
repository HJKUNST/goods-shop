-- goods-shop 스키마. 빈 Supabase 프로젝트에 한 번 실행함.
-- 적용 순서: schema.sql -> functions.sql
-- 기준: PRD 데이터 모델 + DESIGN.md 2장, 4장.

create type order_status as enum (
  'pending', 'paid', 'needs_review', 'expired', 'cancelled', 'refunded'
);

create table products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  name_ko text not null,
  description text,
  active boolean not null default true
);

-- 옵션 없는 상품(스티커)은 option_label이 빈 문자열임
create table variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id),
  option_label text not null default '',
  price int not null check (price > 0),
  active boolean not null default true,
  unique (product_id, option_label)
);

-- 재킷 변경 묶음은 별도 행으로 둠 (총 7행)
create table bundles (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  name_ko text not null,
  price int not null check (price > 0),
  active boolean not null default true
);

create table bundle_slots (
  bundle_id uuid not null references bundles(id),
  product_id uuid not null references products(id),
  primary key (bundle_id, product_id)
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  -- 카카오 로그인 주문만 값이 있음. 탈퇴해도 거래 기록은 남김
  user_id uuid references auth.users(id) on delete set null,
  order_no text unique not null,
  view_token text unique not null,
  customer_name text not null,
  name_normalized text not null,
  phone text not null,
  email text not null,
  fulfillment text not null default 'delivery' check (fulfillment in ('delivery', 'pickup')),
  address text,
  zipcode text,
  subtotal int not null check (subtotal > 0),
  shipping_fee int not null check (shipping_fee >= 0),
  unique_discount int not null check (unique_discount between 10 and 990),
  amount_due int not null,
  status order_status not null default 'pending',
  -- 현재 값이 들어오지 않음 (2026-11-01부터). 구매안전서비스와 현금영수증 방식이 정해지면 다시 씀
  wants_escrow boolean not null default false,
  cash_receipt_no text,
  depositor_mismatch boolean not null default false,
  expires_at timestamptz not null,
  paid_at timestamptz,
  admin_note text,
  lookup_failures int not null default 0,
  lookup_locked_until timestamptz,
  created_at timestamptz not null default now(),
  constraint orders_amount_due_sum check (amount_due = subtotal + shipping_fee - unique_discount),
  constraint orders_delivery_address check (fulfillment = 'pickup' or (address is not null and zipcode is not null)),
  constraint orders_pickup_free check (fulfillment = 'delivery' or shipping_fee = 0)
);

-- 대기 중 주문의 입금액은 서로 겹칠 수 없음
create unique index orders_pending_amount_uniq on orders (amount_due) where status = 'pending';
-- 늦은 입금 조회와 96시간 금액 격리 검사용
create index orders_amount_created_idx on orders (amount_due, created_at);
create index orders_user_idx on orders (user_id, created_at desc);

-- 가격이 붙는 단위. 단품은 bundle_id가 없는 줄, 묶음은 1개당 한 줄
create table order_lines (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  bundle_id uuid references bundles(id),
  label text not null,
  qty int not null check (qty > 0),
  unit_price int not null check (unit_price >= 0)
);
create index order_lines_order_idx on order_lines (order_id);

-- 실물 단위. 마플 발주 CSV는 이 테이블을 집계함
create table order_items (
  line_id uuid not null references order_lines(id) on delete cascade,
  variant_id uuid not null references variants(id),
  qty int not null check (qty > 0),
  primary key (line_id, variant_id)
);

-- 파싱 실패 문자도 저장하므로 amount, received_at은 비어 있을 수 있음
create table deposits (
  id uuid primary key default gen_random_uuid(),
  source_hash text unique not null,  -- sha256(raw_text). 같은 문자 중복 수신 방지
  raw_text text not null,
  amount int check (amount > 0),
  depositor_name text,
  name_normalized text,
  bank text,
  received_at timestamptz,
  match_result text not null default 'unmatched'
    check (match_result in ('exact', 'amount_only', 'late_expired', 'unmatched', 'manual', 'parse_failed')),
  matched_order_id uuid references orders(id),
  processed_at timestamptz,          -- match_deposit 실행 시각. 값이 있으면 다시 매칭하지 않음
  created_at timestamptz not null default now()
);
create index deposits_matched_order_idx on deposits (matched_order_id);

-- 허용된 상태 전이만 통과시킴. 관리자 API와 크론도 이 트리거를 거침
create function orders_guard_status() returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status <> old.status and not (
    (old.status = 'pending'      and new.status in ('paid', 'expired', 'cancelled')) or
    (old.status = 'expired'      and new.status in ('needs_review', 'paid')) or
    (old.status = 'needs_review' and new.status in ('paid', 'cancelled')) or
    (old.status = 'paid'         and new.status = 'refunded')
  ) then
    raise exception 'order status transition % -> % not allowed', old.status, new.status
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger orders_status_guard
  before update of status on orders
  for each row execute function orders_guard_status();

-- 모든 접근은 서버의 service role로만 함
-- 속도 제한 카운터. 키에 IP 원문을 넣지 않음. hit_rate_limit이 오래된 행을 지움
create table rate_limits (
  key text not null,
  window_start timestamptz not null,
  count int not null default 1,
  primary key (key, window_start)
);

alter table products     enable row level security;
alter table variants     enable row level security;
alter table bundles      enable row level security;
alter table bundle_slots enable row level security;
alter table orders       enable row level security;
alter table order_lines  enable row level security;
alter table order_items  enable row level security;
alter table deposits     enable row level security;
alter table rate_limits  enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;
