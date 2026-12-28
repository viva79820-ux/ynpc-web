create schema if not exists private;

create table public.installation_case_staff (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.installation_case_staff enable row level security;
revoke all on table public.installation_case_staff from public, anon, authenticated;
grant select on table public.installation_case_staff to authenticated;

create policy "Staff can read their own access"
on public.installation_case_staff for select to authenticated
using (user_id = (select auth.uid()));

create function private.is_installation_case_staff()
returns boolean
language sql stable security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.installation_case_staff
    where user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_installation_case_staff() from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.is_installation_case_staff() to authenticated;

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

alter table public.installation_cases enable row level security;
revoke all on table public.installation_cases from public, anon, authenticated;
grant select (
  id, status, title, category, region, work_date, summary, customer_request,
  proposal, specs, process, result, photo_paths, related_product_url, published_at
) on public.installation_cases to anon;
grant select on table public.installation_cases to authenticated;
grant insert (
  status, title, category, region, work_date, summary, customer_request,
  proposal, specs, process, result, photo_paths, related_product_url,
  consent_confirmed, redaction_confirmed
) on public.installation_cases to authenticated;
grant update (
  status, title, category, region, work_date, summary, customer_request,
  proposal, specs, process, result, photo_paths, related_product_url,
  consent_confirmed, redaction_confirmed
) on public.installation_cases to authenticated;

create policy "Visitors read published cases"
on public.installation_cases for select to anon
using (status = 'published');

create policy "Staff read cases"
on public.installation_cases for select to authenticated
using ((select private.is_installation_case_staff()));

create policy "Staff create cases"
on public.installation_cases for insert to authenticated
with check ((select private.is_installation_case_staff()));

create policy "Staff update cases"
on public.installation_cases for update to authenticated
using ((select private.is_installation_case_staff()))
with check ((select private.is_installation_case_staff()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('installation-case-photos', 'installation-case-photos', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp']);

-- Validate object ownership before activating a reference. The trigger alone
-- can read Storage metadata without an HTTP Storage operation.
create function private.validate_installation_case()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and not (select private.is_installation_case_staff()) then
    raise exception 'Staff access required' using errcode = '42501';
  end if;

  if exists (
    select 1
    from unnest(new.photo_paths) as photo(path)
    where path is null
       or split_part(path, '/', 1) <> new.id::text
       or path !~ '^[a-f0-9-]{36}/[a-f0-9-]{36}\.(jpg|png|webp)$'
       or not exists (
         select 1 from storage.objects
         where bucket_id = 'installation-case-photos' and name = path
       )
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

revoke all on function private.validate_installation_case() from public, anon, authenticated;

create trigger validate_installation_case
before insert or update on public.installation_cases
for each row execute function private.validate_installation_case();

-- Restrict SELECT to actual downloads, otherwise it also permits signing a URL
-- that can remain usable after a case is made private.
create policy "Visitors download photos attached to published cases"
on storage.objects for select to anon
using (
  bucket_id = 'installation-case-photos'
  and storage.allow_only_operation('storage.object.get_authenticated')
  and exists (
    select 1 from public.installation_cases c
    where c.status = 'published' and c.photo_paths @> array[storage.objects.name]
  )
);

create policy "Staff download and clean up case photos"
on storage.objects for select to authenticated
using (
  bucket_id = 'installation-case-photos'
  and storage.allow_any_operation(array['storage.object.get_authenticated', 'storage.object.delete_many'])
  and (select private.is_installation_case_staff())
);

create policy "Staff upload photos into an existing case"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'installation-case-photos'
  and storage.allow_only_operation('storage.object.upload')
  and (select private.is_installation_case_staff())
  and name ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}\.(jpg|png|webp)$'
  and exists (
    select 1 from public.installation_cases c
    where c.id::text = split_part(storage.objects.name, '/', 1)
  )
);

create policy "Staff delete unreferenced case photos"
on storage.objects for delete to authenticated
using (
  bucket_id = 'installation-case-photos'
  and storage.allow_only_operation('storage.object.delete_many')
  and (select private.is_installation_case_staff())
  and not exists (
    select 1 from public.installation_cases c
    where c.photo_paths @> array[storage.objects.name]
  )
);
