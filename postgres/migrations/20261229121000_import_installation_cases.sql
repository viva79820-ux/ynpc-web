-- Import Supabase-shaped installation case rows into the PostgreSQL draft.
-- Keeps UUID, status, timestamps, consent, redaction, and photo_paths.
-- Photo files are not copied. Disable validate_installation_case so original
-- updated_at and published_at stay unchanged. Same UUID with the same row is
-- skipped. Same UUID with different content raises a conflict and does not
-- overwrite. Any invalid row rolls back the whole import statement.

create function private.import_installation_cases(source_rows jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  item jsonb;
  incoming public.installation_cases%rowtype;
  existing public.installation_cases%rowtype;
  seen uuid[] := '{}';
  inserted_count integer := 0;
  skipped_count integer := 0;
  required_keys text[] := array[
    'id', 'status', 'title', 'category', 'region', 'work_date', 'summary',
    'customer_request', 'proposal', 'specs', 'process', 'result', 'photo_paths',
    'related_product_url', 'consent_confirmed', 'redaction_confirmed',
    'created_at', 'updated_at', 'published_at'
  ];
  required_key text;
begin
  if source_rows is null or jsonb_typeof(source_rows) <> 'array' then
    raise exception 'Installation case import requires a JSON array' using errcode = '22023';
  end if;

  alter table public.installation_cases disable trigger validate_installation_case;

  for item in select value from jsonb_array_elements(source_rows)
  loop
    if jsonb_typeof(item) <> 'object' then
      raise exception 'Invalid installation case row' using errcode = '23514';
    end if;

    foreach required_key in array required_keys
    loop
      if not item ? required_key then
        raise exception 'Invalid installation case row' using errcode = '23514';
      end if;
    end loop;

    incoming.id := (item->>'id')::uuid;
    incoming.status := item->>'status';
    incoming.title := coalesce(item->>'title', '');
    incoming.category := item->>'category';
    incoming.region := coalesce(item->>'region', '');
    incoming.work_date := (item->>'work_date')::date;
    incoming.summary := coalesce(item->>'summary', '');
    incoming.customer_request := coalesce(item->>'customer_request', '');
    incoming.proposal := coalesce(item->>'proposal', '');
    incoming.specs := coalesce(item->'specs', '[]'::jsonb);
    incoming.process := coalesce(item->>'process', '');
    incoming.result := coalesce(item->>'result', '');
    incoming.related_product_url := item->>'related_product_url';
    incoming.consent_confirmed := (item->>'consent_confirmed')::boolean;
    incoming.redaction_confirmed := (item->>'redaction_confirmed')::boolean;
    incoming.created_at := (item->>'created_at')::timestamptz;
    incoming.updated_at := (item->>'updated_at')::timestamptz;
    incoming.published_at := (item->>'published_at')::timestamptz;

    if item->'photo_paths' is null or item->'photo_paths' = 'null'::jsonb then
      incoming.photo_paths := '{}';
    elsif jsonb_typeof(item->'photo_paths') <> 'array' then
      raise exception 'Invalid case photos' using errcode = '23514';
    else
      incoming.photo_paths := array(
        select jsonb_array_elements_text(item->'photo_paths')
      );
    end if;

    if incoming.id = any(seen) then
      raise exception 'Duplicate installation case id in import: %', incoming.id
        using errcode = '23505';
    end if;
    seen := seen || incoming.id;

    if exists (
      select 1
      from unnest(incoming.photo_paths) as photo(path)
      where path is null
         or split_part(path, '/', 1) <> incoming.id::text
         or path !~ '^[a-f0-9-]{36}/[a-f0-9-]{36}\.(jpg|png|webp)$'
    ) or cardinality(incoming.photo_paths) <> (
      select count(distinct path) from unnest(incoming.photo_paths) as photo(path)
    ) then
      raise exception 'Invalid case photos' using errcode = '23514';
    end if;

    if exists (
      select 1 from jsonb_array_elements(incoming.specs) as spec(value)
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

    select * into existing
    from public.installation_cases
    where id = incoming.id;

    if found then
      if existing.status is not distinct from incoming.status
         and existing.title is not distinct from incoming.title
         and existing.category is not distinct from incoming.category
         and existing.region is not distinct from incoming.region
         and existing.work_date is not distinct from incoming.work_date
         and existing.summary is not distinct from incoming.summary
         and existing.customer_request is not distinct from incoming.customer_request
         and existing.proposal is not distinct from incoming.proposal
         and existing.specs is not distinct from incoming.specs
         and existing.process is not distinct from incoming.process
         and existing.result is not distinct from incoming.result
         and existing.photo_paths is not distinct from incoming.photo_paths
         and existing.related_product_url is not distinct from incoming.related_product_url
         and existing.consent_confirmed is not distinct from incoming.consent_confirmed
         and existing.redaction_confirmed is not distinct from incoming.redaction_confirmed
         and existing.created_at is not distinct from incoming.created_at
         and existing.updated_at is not distinct from incoming.updated_at
         and existing.published_at is not distinct from incoming.published_at
      then
        skipped_count := skipped_count + 1;
      else
        raise exception 'Installation case conflict: %', incoming.id
          using errcode = '23505';
      end if;
    else
      insert into public.installation_cases (
        id, status, title, category, region, work_date, summary, customer_request,
        proposal, specs, process, result, photo_paths, related_product_url,
        consent_confirmed, redaction_confirmed, created_at, updated_at, published_at
      ) values (
        incoming.id, incoming.status, incoming.title, incoming.category, incoming.region,
        incoming.work_date, incoming.summary, incoming.customer_request, incoming.proposal,
        incoming.specs, incoming.process, incoming.result, incoming.photo_paths,
        incoming.related_product_url, incoming.consent_confirmed, incoming.redaction_confirmed,
        incoming.created_at, incoming.updated_at, incoming.published_at
      );
      inserted_count := inserted_count + 1;
    end if;
  end loop;

  alter table public.installation_cases enable trigger validate_installation_case;

  return jsonb_build_object(
    'inserted', inserted_count,
    'skipped', skipped_count,
    'total', inserted_count + skipped_count
  );
end;
$$;

revoke all on function private.import_installation_cases(jsonb) from public;
