-- Store separate terms and privacy consent on the Better Auth user row.
-- Clients cannot write these columns through signup or profile update.

alter table "user"
  add column if not exists "termsVersion" text,
  add column if not exists "termsAgreedAt" timestamptz,
  add column if not exists "privacyVersion" text,
  add column if not exists "privacyAgreedAt" timestamptz;
