-- PostgreSQL draft for shop products. Does not connect to Railway or apply itself.
-- Amounts are whole won. NULL means not entered; 0 means zero won or zero stock.
-- Option products use the sum of option stock as total stock. Product stock_qty
-- stays NULL while use_options is true.
-- Notice columns follow the 816497f staff form: notice item, import/portable
-- conditions, and office-equipment disclosure values. Other notice items are
-- stored as 'other' without guessed fields.
-- Photo refs are stored as text. File existence and path format are checked by
-- the server after photo storage is chosen.
-- The 9007199254740991 cap follows the current staff number check. The final
-- database integer type is still a draft choice.

create schema if not exists private;

create table public.shop_products (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'draft' check (status in ('draft', 'on_sale', 'stopped')),
  category text check (category is null or category in ('조립PC', '중고PC', '주변기기')),
  name text not null default '' check (char_length(name) <= 100),
  price_won bigint check (
    price_won is null or (price_won >= 0 and price_won <= 9007199254740991)
  ),
  use_options boolean not null default false,
  stock_qty bigint check (
    stock_qty is null or (stock_qty >= 0 and stock_qty <= 9007199254740991)
  ),
  main_photo_ref text check (
    main_photo_ref is null or nullif(btrim(main_photo_ref), '') is not null
  ),
  detail_mode text not null default 'write' check (detail_mode in ('write', 'html')),
  detail_write text not null default '',
  detail_html text not null default '',
  condition text check (condition is null or condition in ('new', 'used')),
  model_name text not null default '',
  brand text not null default '',
  maker text not null default '',
  origin text not null default '',
  kc_status text check (kc_status is null or kc_status in ('target', 'nontarget', 'exempt')),
  kc_org text not null default '',
  kc_no text not null default '',
  energy_status text check (energy_status is null or energy_status in ('yes', 'no')),
  energy_grade text not null default '',
  notice_item text check (notice_item is null or notice_item in ('office', 'other')),
  imported text check (imported is null or imported in ('yes', 'no')),
  parallel_import text check (parallel_import is null or parallel_import in ('yes', 'no')),
  portable text check (portable is null or portable in ('yes', 'no')),
  notice_product_name text not null default '',
  notice_model_name text not null default '',
  notice_kc_mark text not null default '',
  notice_kc_identifier text not null default '',
  notice_kc_exempt text not null default '',
  notice_rated_voltage text not null default '',
  notice_power_consumption text not null default '',
  notice_energy_grade text not null default '',
  notice_release_year_month text not null default '',
  notice_manufacturer text not null default '',
  notice_importer text not null default '',
  notice_parallel_import text not null default '',
  notice_country text not null default '',
  notice_size text not null default '',
  notice_weight text not null default '',
  notice_main_specs text not null default '',
  notice_warranty text not null default '',
  notice_as_manager_phone text not null default '',
  ship_fee_type text check (ship_fee_type is null or ship_fee_type in ('free', 'paid')),
  ship_amount_won bigint check (
    ship_amount_won is null or (ship_amount_won >= 0 and ship_amount_won <= 9007199254740991)
  ),
  island_fee_won bigint check (
    island_fee_won is null or (island_fee_won >= 0 and island_fee_won <= 9007199254740991)
  ),
  ship_method text check (ship_method is null or ship_method in ('직접배송', '택배')),
  ship_period text not null default '',
  return_fee_won bigint check (
    return_fee_won is null or (return_fee_won >= 0 and return_fee_won <= 9007199254740991)
  ),
  exchange_fee_won bigint check (
    exchange_fee_won is null or (exchange_fee_won >= 0 and exchange_fee_won <= 9007199254740991)
  ),
  as_phone text not null default '',
  as_guide text not null default '',
  special_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sale_started_at timestamptz,
  constraint shop_products_option_stock_on_product check (
    use_options = false or stock_qty is null
  ),
  constraint shop_products_free_shipping_amounts check (
    ship_fee_type is distinct from 'free'
    or (ship_amount_won is null and island_fee_won is null)
  )
);

create table public.shop_product_options (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.shop_products (id) on delete cascade,
  sort_order integer not null check (sort_order >= 0),
  name text not null default '',
  extra_won bigint check (
    extra_won is null or (extra_won >= 0 and extra_won <= 9007199254740991)
  ),
  stock_qty bigint check (
    stock_qty is null or (stock_qty >= 0 and stock_qty <= 9007199254740991)
  ),
  unique (product_id, sort_order)
);

create table public.shop_product_photos (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.shop_products (id) on delete cascade,
  sort_order integer not null check (sort_order >= 0),
  photo_ref text not null check (nullif(btrim(photo_ref), '') is not null),
  unique (product_id, sort_order),
  unique (product_id, photo_ref)
);

create index shop_products_status_updated
on public.shop_products (status, updated_at desc, id desc);

create index shop_products_on_sale_category
on public.shop_products (category, sale_started_at desc, id desc)
where status = 'on_sale';

create index shop_product_options_product
on public.shop_product_options (product_id, sort_order);

create index shop_product_photos_product
on public.shop_product_photos (product_id, sort_order);

revoke all on table public.shop_products from public;
revoke all on table public.shop_product_options from public;
revoke all on table public.shop_product_photos from public;

create function private.parse_whole_amount(raw text)
returns bigint
language plpgsql
immutable
set search_path = ''
as $$
declare
  trimmed text;
  digits text;
begin
  if raw is null then
    return null;
  end if;
  trimmed := btrim(raw);
  if trimmed = '' then
    return null;
  end if;
  if trimmed !~ '^(?:0|[1-9][0-9]*|[1-9][0-9]{0,2}(?:,[0-9]{3})+)$' then
    raise exception 'Invalid whole amount' using errcode = '22P02';
  end if;
  digits := replace(trimmed, ',', '');
  if length(digits) > 16
     or (length(digits) = 16 and digits > '9007199254740991') then
    raise exception 'Whole amount overflow' using errcode = '22003';
  end if;
  return digits::bigint;
end;
$$;

revoke all on function private.parse_whole_amount(text) from public;

create function private.shop_product_total_stock(p_product_id uuid)
returns bigint
language sql
stable
set search_path = ''
as $$
  select case
    when p.use_options then (
      select case
        when count(*) = 0 then null
        when count(*) filter (where o.stock_qty is null) > 0 then null
        else coalesce(sum(o.stock_qty), 0)
      end
      from public.shop_product_options o
      where o.product_id = p.id
    )
    else p.stock_qty
  end
  from public.shop_products p
  where p.id = p_product_id;
$$;

revoke all on function private.shop_product_total_stock(uuid) from public;

create function private.shop_product_sale_ready(p public.shop_products)
returns boolean
language plpgsql
stable
set search_path = ''
as $$
declare
  option_count integer;
  incomplete_options integer;
begin
  if p.category is null
     or nullif(btrim(p.name), '') is null
     or p.price_won is null
     or nullif(btrim(p.main_photo_ref), '') is null
     or (
       nullif(btrim(p.detail_write), '') is null
       and nullif(btrim(p.detail_html), '') is null
     )
     or p.condition is null
     or p.kc_status is null
     or (p.kc_status = 'target' and nullif(btrim(p.kc_no), '') is null)
     or p.energy_status is null
     or (p.energy_status = 'yes' and nullif(btrim(p.energy_grade), '') is null)
     or p.notice_item is distinct from 'office'
     or p.imported is null
     or p.portable is null
     or (p.imported = 'yes' and p.parallel_import is null)
     or nullif(btrim(p.notice_product_name), '') is null
     or nullif(btrim(p.notice_model_name), '') is null
     or nullif(btrim(p.notice_rated_voltage), '') is null
     or nullif(btrim(p.notice_power_consumption), '') is null
     or nullif(btrim(p.notice_release_year_month), '') is null
     or nullif(btrim(p.notice_manufacturer), '') is null
     or nullif(btrim(p.notice_country), '') is null
     or nullif(btrim(p.notice_size), '') is null
     or nullif(btrim(p.notice_main_specs), '') is null
     or nullif(btrim(p.notice_warranty), '') is null
     or nullif(btrim(p.notice_as_manager_phone), '') is null
     or (p.kc_status = 'target' and nullif(btrim(p.notice_kc_mark), '') is null)
     or (p.kc_status = 'exempt' and nullif(btrim(p.notice_kc_exempt), '') is null)
     or (p.energy_status = 'yes' and nullif(btrim(p.notice_energy_grade), '') is null)
     or (
       p.imported = 'yes'
       and p.parallel_import = 'no'
       and nullif(btrim(p.notice_importer), '') is null
     )
     or (p.portable = 'yes' and nullif(btrim(p.notice_weight), '') is null)
     or p.ship_fee_type is null
     or p.ship_method is null
     or (p.ship_fee_type = 'paid' and p.ship_amount_won is null)
     or nullif(btrim(p.as_phone), '') is null
     or nullif(btrim(p.as_guide), '') is null then
    return false;
  end if;

  if p.use_options then
    select count(*), count(*) filter (
      where nullif(btrim(o.name), '') is null or o.stock_qty is null
    )
    into option_count, incomplete_options
    from public.shop_product_options o
    where o.product_id = p.id;
    if option_count = 0 or incomplete_options > 0 then
      return false;
    end if;
  elsif p.stock_qty is null then
    return false;
  end if;

  return true;
end;
$$;

revoke all on function private.shop_product_sale_ready(public.shop_products) from public;

create function private.validate_shop_product()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.use_options then
    new.stock_qty := null;
  elsif exists (
    select 1 from public.shop_product_options o where o.product_id = new.id
  ) then
    raise exception 'Option rows require use_options' using errcode = '23514';
  end if;

  if new.status = 'on_sale' and not private.shop_product_sale_ready(new) then
    raise exception 'Product is not ready for sale' using errcode = '23514';
  end if;

  new.updated_at := clock_timestamp();
  if new.status = 'on_sale' then
    if tg_op = 'INSERT' or old.status <> 'on_sale' then
      new.sale_started_at := new.updated_at;
    end if;
  elsif new.status = 'draft' then
    new.sale_started_at := null;
  end if;
  return new;
end;
$$;

revoke all on function private.validate_shop_product() from public;

create trigger validate_shop_product
before insert or update on public.shop_products
for each row execute function private.validate_shop_product();

create function private.validate_shop_product_option()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  parent public.shop_products;
begin
  select * into parent
  from public.shop_products
  where id = new.product_id;
  if not found then
    raise exception 'Unknown product' using errcode = '23503';
  end if;
  if not parent.use_options then
    raise exception 'Option rows require use_options' using errcode = '23514';
  end if;
  if parent.status = 'on_sale'
     and (nullif(btrim(new.name), '') is null or new.stock_qty is null) then
    raise exception 'On-sale option is incomplete' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.validate_shop_product_option() from public;

create trigger validate_shop_product_option
before insert or update on public.shop_product_options
for each row execute function private.validate_shop_product_option();

create function private.guard_shop_product_option_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  parent public.shop_products;
  remaining integer;
begin
  select * into parent
  from public.shop_products
  where id = old.product_id;
  if not found or parent.status <> 'on_sale' then
    return old;
  end if;
  select count(*) into remaining
  from public.shop_product_options
  where product_id = old.product_id and id <> old.id;
  if remaining = 0 then
    raise exception 'On-sale option product needs at least one option' using errcode = '23514';
  end if;
  return old;
end;
$$;

revoke all on function private.guard_shop_product_option_delete() from public;

create trigger guard_shop_product_option_delete
before delete on public.shop_product_options
for each row execute function private.guard_shop_product_option_delete();

create view public.shop_product_stock
with (security_barrier = true) as
select
  p.id,
  p.status,
  p.use_options,
  private.shop_product_total_stock(p.id) as total_stock,
  (
    private.shop_product_total_stock(p.id) is not null
    and private.shop_product_total_stock(p.id) = 0
  ) as sold_out
from public.shop_products p;

create view public.public_shop_product_list
with (security_barrier = true) as
select
  p.id,
  p.category,
  p.name,
  p.price_won,
  p.main_photo_ref,
  s.total_stock,
  s.sold_out,
  p.sale_started_at
from public.shop_products p
join public.shop_product_stock s on s.id = p.id
where p.status = 'on_sale';

create view public.public_shop_product_detail
with (security_barrier = true) as
select
  p.id,
  p.category,
  p.name,
  p.price_won,
  p.use_options,
  s.total_stock,
  s.sold_out,
  p.main_photo_ref,
  p.detail_mode,
  p.detail_write,
  p.detail_html,
  p.condition,
  p.model_name,
  p.brand,
  p.maker,
  p.origin,
  p.kc_status,
  p.kc_org,
  p.kc_no,
  p.energy_status,
  p.energy_grade,
  p.notice_item,
  p.imported,
  p.parallel_import,
  p.portable,
  p.notice_product_name,
  p.notice_model_name,
  p.notice_kc_mark,
  p.notice_kc_identifier,
  p.notice_kc_exempt,
  p.notice_rated_voltage,
  p.notice_power_consumption,
  p.notice_energy_grade,
  p.notice_release_year_month,
  p.notice_manufacturer,
  p.notice_importer,
  p.notice_parallel_import,
  p.notice_country,
  p.notice_size,
  p.notice_weight,
  p.notice_main_specs,
  p.notice_warranty,
  p.notice_as_manager_phone,
  p.ship_fee_type,
  p.ship_amount_won,
  p.island_fee_won,
  p.ship_method,
  p.ship_period,
  p.return_fee_won,
  p.exchange_fee_won,
  p.as_phone,
  p.as_guide,
  p.special_note,
  p.sale_started_at
from public.shop_products p
join public.shop_product_stock s on s.id = p.id
where p.status = 'on_sale';

revoke all on table public.shop_product_stock from public;
revoke all on table public.public_shop_product_list from public;
revoke all on table public.public_shop_product_detail from public;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'ynpc_public_reader') then
    create role ynpc_public_reader nologin;
  end if;
end
$$;

grant usage on schema public to ynpc_public_reader;
grant select on table public.public_shop_product_list to ynpc_public_reader;
grant select on table public.public_shop_product_detail to ynpc_public_reader;
