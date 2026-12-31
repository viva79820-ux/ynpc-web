begin;

-- Better Auth uses verification for several purposes. Only reset rows store a user ID here.
alter table public."verification"
  add column "passwordResetUserId" text generated always as (
    case when "identifier" like 'reset-password:%' then "value" end
  ) stored;

alter table public."verification"
  add constraint "verification_passwordResetUserId_fkey"
  foreign key ("passwordResetUserId") references public."user" ("id") on delete cascade not valid;

delete from public."verification" as verification
where verification."passwordResetUserId" is not null
  and not exists (
    select 1 from public."user" where "id" = verification."passwordResetUserId"
  );

alter table public."verification" validate constraint "verification_passwordResetUserId_fkey";

create index "verification_passwordResetUserId_idx" on public."verification" ("passwordResetUserId")
  where "passwordResetUserId" is not null;

create function public.skip_reset_for_deleted_user() returns trigger
language plpgsql as $$
begin
  -- Wait for concurrent withdrawal. With no owner, INSERT RETURNING returns no row.
  -- Better Auth then returns its usual reset-request response without sending mail.
  perform 1 from public."user" where "id" = new."value" for key share;
  if not found then
    return null;
  end if;
  return new;
end;
$$;

create trigger skip_reset_for_deleted_user
before insert on public."verification"
for each row when (new."identifier" like 'reset-password:%')
execute function public.skip_reset_for_deleted_user();

commit;
