create extension if not exists "pgcrypto";

create table if not exists employees (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  role text,
  daily_rate numeric(12, 2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists deduction_types (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists payroll_entries (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  entry_date date not null,
  gross_pay numeric(12, 2) not null default 0,
  manual_adjustment numeric(12, 2) not null default 0,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists employee_deductions (
  id uuid primary key default gen_random_uuid(),
  payroll_entry_id uuid not null references payroll_entries(id) on delete cascade,
  deduction_type_id uuid not null references deduction_types(id) on delete restrict,
  amount numeric(12, 2) not null check (amount >= 0),
  created_at timestamptz not null default now()
);

create index if not exists payroll_entries_entry_date_idx on payroll_entries(entry_date);
create index if not exists payroll_entries_employee_id_idx on payroll_entries(employee_id);
create index if not exists employee_deductions_payroll_entry_id_idx on employee_deductions(payroll_entry_id);

-- Weekly deductions (one amount per employee per deduction type per week; week_start_date = Monday of that week).
create table if not exists employee_week_deductions (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  week_start_date date not null,
  deduction_type_id uuid not null references deduction_types(id) on delete restrict,
  amount numeric(12, 2) not null check (amount >= 0),
  created_at timestamptz not null default now(),
  unique (employee_id, week_start_date, deduction_type_id)
);

create index if not exists employee_week_deductions_week_idx on employee_week_deductions(week_start_date);
create index if not exists employee_week_deductions_employee_id_idx on employee_week_deductions(employee_id);

-- Weekly incentives / bonuses (same week key as deductions: week_start_date = Monday).
create table if not exists incentive_types (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists employee_week_incentives (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  week_start_date date not null,
  incentive_type_id uuid not null references incentive_types(id) on delete restrict,
  amount numeric(12, 2) not null check (amount >= 0),
  created_at timestamptz not null default now(),
  unique (employee_id, week_start_date, incentive_type_id)
);

create index if not exists employee_week_incentives_week_idx on employee_week_incentives(week_start_date);
create index if not exists employee_week_incentives_employee_id_idx on employee_week_incentives(employee_id);

alter table employees add column if not exists daily_rate numeric(12, 2) not null default 0;
alter table payroll_entries add column if not exists gross_pay numeric(12, 2) not null default 0;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'employees'
      and column_name = 'base_salary'
  ) and exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'employees'
      and column_name = 'salary_period'
  ) then
    execute '
      update employees
      set daily_rate = case
        when daily_rate > 0 then daily_rate
        when coalesce(salary_period, '''') = ''weekly'' then coalesce(base_salary, 0) / 7
        when coalesce(salary_period, '''') = ''monthly'' then coalesce(base_salary, 0) / 30.4375
        else coalesce(base_salary, 0)
      end
      where daily_rate = 0 and (coalesce(base_salary, 0) > 0 or coalesce(salary_period, '''') <> '''')
    ';
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from payroll_entries
    group by employee_id, entry_date
    having count(*) > 1
  ) then
    create unique index if not exists payroll_entries_employee_date_unique_idx
      on payroll_entries(employee_id, entry_date);
  end if;
end $$;

-- Personal single-user MVP: no auth for now.
-- In Supabase dashboard:
-- 1) disable RLS for these tables, or
-- 2) create permissive policies for anon role.
