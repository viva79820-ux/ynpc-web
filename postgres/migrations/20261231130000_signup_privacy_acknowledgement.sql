-- Preserve the original privacy consent records and store acknowledgements in separate columns.
alter table "user"
  add column if not exists "privacyAcknowledgedVersion" text,
  add column if not exists "privacyAcknowledgedAt" timestamptz;
