-- PostgreSQL draft for installation cases. Does not use Supabase auth or storage.
-- Existing UUID, status, published_at, photo_paths, consent_confirmed, and
-- redaction_confirmed are kept. Photo file existence is checked by the server
-- after storage is replaced. Disable validate_installation_case while importing
-- rows so original updated_at and published_at stay unchanged.

create schema if not exists private;

create table public.installation_cases (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'draft' check (status in ('draft', 'published', 'private')),
  title text not null default '' check (char_length(title) <= 100),
  category text check (category in ('assembly', 'office', 'academy', 'store')),
  region text not null default '' check (char_length(region) <= 60),
  work_date date,
  summary text not null default '' check (char_length(summary) <= 120),
  customer_request text not null default '' check (char_length(customer_request) <= 3000),
  proposal text not null default '' check (char_length(proposal) <= 3000),
  specs jsonb not null default '[]'::jsonb,
  process text not null default '' check (char_length(process) <= 5000),
  result text not null default '' check (char_length(result) <= 3000),
  photo_paths text[] not null default '{}',
  related_product_url text check (
    char_length(related_product_url) <= 2048 and related_product_url ~ '^https://[^[:space:]]+$'
  ),
  consent_confirmed boolean not null default false,
  redaction_confirmed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  constraint installation_case_specs_are_list check (
    case when jsonb_typeof(specs) = 'array' then jsonb_array_length(specs) <= 20 else false end
  ),
  constraint installation_case_photo_count check (cardinality(photo_paths) <= 10),
  constraint installation_case_publication_requirements check (
    status <> 'published' or (
      nullif(btrim(title), '') is not null and category is not null
      and nullif(btrim(process), '') is not null and cardinality(photo_paths) > 0
      and consent_confirmed and redaction_confirmed and published_at is not null
    )
  )
);

create index installation_cases_public_order
on public.installation_cases (published_at desc, id desc)
where status = 'published';

create index installation_cases_public_category_order
on public.installation_cases (category, published_at desc, id desc)
where status = 'published';

create index installation_cases_photo_paths
on public.installation_cases using gin (photo_paths);

revoke all on table public.installation_cases from public;

create function private.validate_installation_case()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1
    from unnest(new.photo_paths) as photo(path)
    where path is null
       or split_part(path, '/', 1) <> new.id::text
       or path !~ '^[a-f0-9-]{36}/[a-f0-9-]{36}\.(jpg|png|webp)$'
  ) or cardinality(new.photo_paths) <> (
    select count(distinct path) from unnest(new.photo_paths) as photo(path)
  ) then
    raise exception 'Invalid case photos' using errcode = '23514';
  end if;

  if exists (
    select 1 from jsonb_array_elements(new.specs) as spec(value)
    where jsonb_typeof(value) <> 'object'
       or jsonb_typeof(value->'name') is distinct from 'string'
       or jsonb_typeof(value->'description') is distinct from 'string'
       or jsonb_typeof(value->'quantity') is distinct from 'string'
       or char_length(value->>'name') > 60
       or char_length(value->>'description') > 300
       or char_length(value->>'quantity') > 40
  ) then
    raise exception 'Invalid case specifications' using errcode = '23514';
  end if;

  new.updated_at := clock_timestamp();
  if new.status = 'published' then
    if tg_op = 'INSERT' or old.status <> 'published' then
      new.published_at := new.updated_at;
    end if;
  else
    new.published_at := null;
  end if;
  return new;
end;
$$;

revoke all on function private.validate_installation_case() from public;

create trigger validate_installation_case
before insert or update on public.installation_cases
for each row execute function private.validate_installation_case();

create view public.public_installation_case_list
with (security_barrier = true) as
select
  id, title, category, region, summary, photo_paths, published_at
from public.installation_cases
where status = 'published';

create view public.public_installation_case_detail
with (security_barrier = true) as
select
  id, title, category, region, work_date, customer_request, proposal,
  specs, process, result, photo_paths, related_product_url
from public.installation_cases
where status = 'published';

revoke all on table public.public_installation_case_list from public;
revoke all on table public.public_installation_case_detail from public;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'ynpc_public_reader') then
    create role ynpc_public_reader nologin;
  end if;
end
$$;

grant usage on schema public to ynpc_public_reader;
grant select on table public.public_installation_case_list to ynpc_public_reader;
grant select on table public.public_installation_case_detail to ynpc_public_reader;
