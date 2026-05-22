-- ─── Hyrox Readiness — Supabase Schema ───────────────────────────────────────
-- Safe to re-run: drops and recreates policies, handles existing constraints

-- Enable UUID extension
create extension if not exists "pgcrypto";

-- ─── Profiles ────────────────────────────────────────────────────────────────
create table if not exists profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  name text not null,
  age integer,
  sex text check (sex in ('male', 'female', 'other')),
  fitness_tier integer check (fitness_tier between 1 and 4) default 2,
  current_5k_seconds integer,
  weekly_exercise_frequency integer,
  fitness_background text,
  division text default 'doubles_open',
  partner_id uuid references profiles(id),
  group_id uuid,
  onboarding_complete boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ─── Groups ───────────────────────────────────────────────────────────────────
create table if not exists groups (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  invite_code text unique not null,
  created_by uuid references profiles(id),
  race_date date,
  created_at timestamptz default now()
);

-- Add foreign key for group_id
alter table profiles drop constraint if exists profiles_group_id_fkey;
alter table profiles
  add constraint profiles_group_id_fkey
  foreign key (group_id) references groups(id) on delete set null
  not valid;

-- ─── Group Members ────────────────────────────────────────────────────────────
create table if not exists group_members (
  group_id uuid references groups(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  joined_at timestamptz default now(),
  primary key (group_id, user_id)
);

-- ─── Training Plans ───────────────────────────────────────────────────────────
create table if not exists training_plans (
  id text primary key,
  user_id uuid references profiles(id) on delete cascade,
  fitness_tier integer,
  race_date date,
  start_date date,
  total_weeks integer default 20,
  generated_at timestamptz default now()
);

-- ─── Workouts ─────────────────────────────────────────────────────────────────
create table if not exists workouts (
  id text primary key,
  plan_id text references training_plans(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  week_number integer not null,
  day_of_week integer not null check (day_of_week between 0 and 6),
  scheduled_date date not null,
  phase text check (phase in ('running_base', 'build', 'hyrox_specific', 'taper')),
  workout_type text not null,
  title text not null,
  description text,
  duration_minutes integer default 0,
  distance_km decimal(5,2),
  details jsonb default '[]',
  is_partner_session boolean default false,
  created_at timestamptz default now()
);

create index if not exists workouts_user_date on workouts(user_id, scheduled_date);
create index if not exists workouts_user_week on workouts(user_id, week_number);

-- ─── Workout Logs ─────────────────────────────────────────────────────────────
create table if not exists workout_logs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) on delete cascade,
  workout_id text references workouts(id) on delete cascade,
  completed_at timestamptz default now(),
  actual_duration_minutes integer,
  actual_distance_km decimal(5,2),
  notes text,
  rating integer check (rating between 1 and 5),
  perceived_effort integer check (perceived_effort between 1 and 5)
);

create index if not exists workout_logs_user on workout_logs(user_id);
create index if not exists workout_logs_workout on workout_logs(workout_id);

-- ─── Nutrition Logs ───────────────────────────────────────────────────────────
create table if not exists nutrition_logs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) on delete cascade,
  log_date date not null,
  protein_check text check (protein_check in ('yes', 'mostly', 'no')),
  hydration_check text check (hydration_check in ('yes', 'mostly', 'no')),
  overall_rating integer check (overall_rating between 1 and 5),
  notes text,
  created_at timestamptz default now(),
  unique(user_id, log_date)
);

-- ─── Row Level Security ───────────────────────────────────────────────────────
alter table profiles enable row level security;
alter table training_plans enable row level security;
alter table workouts enable row level security;
alter table workout_logs enable row level security;
alter table nutrition_logs enable row level security;
alter table groups enable row level security;
alter table group_members enable row level security;

-- Drop existing policies before recreating
drop policy if exists "Users manage own profile" on profiles;
drop policy if exists "Users manage own plans" on training_plans;
drop policy if exists "Users manage own workouts" on workouts;
drop policy if exists "Users manage own logs" on workout_logs;
drop policy if exists "Users manage own nutrition" on nutrition_logs;
drop policy if exists "Group members can read group" on groups;
drop policy if exists "Authenticated users can create groups" on groups;
drop policy if exists "Members can see group members" on group_members;
drop policy if exists "Users can join groups" on group_members;

-- Recreate policies
create policy "Users manage own profile" on profiles
  for all using (auth.uid() = id);

create policy "Users manage own plans" on training_plans
  for all using (auth.uid() = user_id);

create policy "Users manage own workouts" on workouts
  for all using (auth.uid() = user_id);

create policy "Users manage own logs" on workout_logs
  for all using (auth.uid() = user_id);

create policy "Users manage own nutrition" on nutrition_logs
  for all using (auth.uid() = user_id);

create policy "Group members can read group" on groups
  for select using (true);

create policy "Authenticated users can create groups" on groups
  for insert with check (auth.uid() = created_by);

create policy "Members can see group members" on group_members
  for select using (
    group_id in (select group_id from group_members where user_id = auth.uid())
  );

create policy "Users can join groups" on group_members
  for insert with check (auth.uid() = user_id);

-- ─── Trigger ─────────────────────────────────────────────────────────────────
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists profiles_updated_at on profiles;
create trigger profiles_updated_at
  before update on profiles
  for each row execute function update_updated_at();
