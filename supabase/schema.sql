-- Crystal People (Lite) — Monthly Performance Check-ins
-- ponytail: RLS left disabled because the assignment uses hardcoded users without Supabase Auth.
-- Enable RLS + auth.uid() policies if upgrading to real authentication.

create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  employee_id text not null,
  employee_name text not null,
  manager_name text not null,
  review_month text not null, -- YYYY-MM
  output_quality int not null check (output_quality between 1 and 5),
  attendance int not null check (attendance between 1 and 5),
  teamwork int not null check (teamwork between 1 and 5),
  comment text not null,
  created_at timestamptz not null default now()
);

create index if not exists reviews_employee_month_idx
  on reviews (employee_id, review_month desc, created_at desc);

create unique index if not exists reviews_employee_month_uidx
  on reviews (employee_id, review_month);

alter table reviews disable row level security;
