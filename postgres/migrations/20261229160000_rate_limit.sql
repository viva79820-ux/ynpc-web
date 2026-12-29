-- Persist Better Auth rate-limit counters in PostgreSQL.
-- A process restart must not reset the current window.

create table "rateLimit" (
  "id" text not null primary key,
  "key" text not null unique,
  "count" integer not null,
  "lastRequest" bigint not null
);
