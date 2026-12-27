create table profiles (
  id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null default 'Friend' check (length(trim(name)) > 0),
  goal int not null default 8 check (goal between 1 and 30),
  glass_size int not null default 250 check (glass_size between 50 and 2000),
  reminder_enabled boolean not null default true,
  frequency text not null default 'Every day' check (frequency in ('Every day','Weekdays','Weekends'))
);
create table drink_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  ml int not null check (ml > 0),
  logged_at timestamptz not null default now()
);
create table reminders (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  time text not null check (time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  enabled boolean not null default true,
  unique (user_id, time)
);
alter table profiles enable row level security;
alter table drink_logs enable row level security;
alter table reminders enable row level security;
create policy own on profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy own on drink_logs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on reminders for all using (user_id = auth.uid()) with check (user_id = auth.uid());
