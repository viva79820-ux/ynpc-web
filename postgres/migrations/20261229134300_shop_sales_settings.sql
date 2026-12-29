-- Common staff sales settings. Does not connect to Railway or apply itself.
-- Amounts are whole won. NULL means not entered; 0 means zero won.
-- Proposed policy amounts are not inserted as defaults.
-- Product rows keep their own shipping values.

create table public.shop_sales_settings (
  id smallint primary key default 1 check (id = 1),
  base_ship_fee_won bigint check (
    base_ship_fee_won is null
    or (base_ship_fee_won >= 0 and base_ship_fee_won <= 9007199254740991)
  ),
  ship_method text check (ship_method is null or ship_method in ('직접배송', '택배')),
  ship_period text not null default '',
  island_fee_won bigint check (
    island_fee_won is null or (island_fee_won >= 0 and island_fee_won <= 9007199254740991)
  ),
  return_fee_won bigint check (
    return_fee_won is null or (return_fee_won >= 0 and return_fee_won <= 9007199254740991)
  ),
  exchange_fee_won bigint check (
    exchange_fee_won is null or (exchange_fee_won >= 0 and exchange_fee_won <= 9007199254740991)
  ),
  as_guide text not null default '',
  updated_at timestamptz not null default now()
);

revoke all on table public.shop_sales_settings from public;
