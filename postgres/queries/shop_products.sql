-- Staff product read. $1 product id.
-- total_stock is product stock_qty, or the option stock sum when use_options.
-- sold_out is true only when total_stock is entered and equals 0.
select
  p.id,
  p.status,
  p.category,
  p.name,
  p.price_won,
  p.use_options,
  p.stock_qty,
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
  p.created_at,
  p.updated_at,
  p.sale_started_at
from public.shop_products p
join public.shop_product_stock s on s.id = p.id
where p.id = $1;

-- Staff option rows. $1 product id.
select id, sort_order, name, extra_won, stock_qty
from public.shop_product_options
where product_id = $1
order by sort_order, id;

-- Staff extra photos. $1 product id.
select id, sort_order, photo_ref
from public.shop_product_photos
where product_id = $1
order by sort_order, id;

-- Parse a staff amount or stock string. Empty stays NULL. 0 stays 0.
-- $1 raw text such as '', '0', '1,250,000'.
select private.parse_whole_amount($1) as whole_amount;

-- Public list. Draft and stopped rows are absent. $1 category or null.
select id, category, name, price_won, main_photo_ref, total_stock, sold_out, sale_started_at
from public.public_shop_product_list
where ($1::text is null or category = $1)
order by sale_started_at desc, id desc;

-- Public detail. $1 product id.
select *
from public.public_shop_product_detail
where id = $1;
