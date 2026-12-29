-- Public list. Matches case-src/public.js list fields and published-only filter.
-- $1 category or null, $2 title search or empty, $3 limit, $4 offset.
select id, title, category, region, summary, photo_paths, published_at
from public.public_installation_case_list
where ($1::text is null or category = $1)
  and ($2::text = '' or title ilike '%' || $2 || '%')
order by published_at desc, id desc
limit $3 offset $4;

-- Public detail. Matches case-src/public.js detail fields.
-- $1 case id. Draft and private rows are absent from the view.
select
  id, title, category, region, work_date, customer_request, proposal,
  specs, process, result, photo_paths, related_product_url
from public.public_installation_case_detail
where id = $1;
