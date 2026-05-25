
-- profiles
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  default_currency text not null default 'USD',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "users view own profile" on public.profiles for select using (auth.uid() = id);
create policy "users update own profile" on public.profiles for update using (auth.uid() = id);
create policy "users insert own profile" on public.profiles for insert with check (auth.uid() = id);

-- auto create profile
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email));
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- firms
create table public.firms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);
alter table public.firms enable row level security;
create policy "own firms select" on public.firms for select using (auth.uid() = user_id);
create policy "own firms insert" on public.firms for insert with check (auth.uid() = user_id);
create policy "own firms update" on public.firms for update using (auth.uid() = user_id);
create policy "own firms delete" on public.firms for delete using (auth.uid() = user_id);

-- categories with monthly_limit
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null,
  monthly_limit numeric(12,2) not null default 0,
  color text default '#6366f1',
  created_at timestamptz not null default now()
);
alter table public.categories enable row level security;
create policy "own cats select" on public.categories for select using (auth.uid() = user_id);
create policy "own cats insert" on public.categories for insert with check (auth.uid() = user_id);
create policy "own cats update" on public.categories for update using (auth.uid() = user_id);
create policy "own cats delete" on public.categories for delete using (auth.uid() = user_id);

-- expenses
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  firm_id uuid references public.firms on delete set null,
  category_id uuid references public.categories on delete set null,
  amount numeric(14,2) not null,
  currency text not null default 'USD',
  vendor text not null,
  description text,
  date date not null default current_date,
  gst_applicable boolean not null default false,
  vendor_nationality text,
  confidence numeric(4,3),
  ai_suggested_category text,
  manual_override boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.expenses enable row level security;
create policy "own exp select" on public.expenses for select using (auth.uid() = user_id);
create policy "own exp insert" on public.expenses for insert with check (auth.uid() = user_id);
create policy "own exp update" on public.expenses for update using (auth.uid() = user_id);
create policy "own exp delete" on public.expenses for delete using (auth.uid() = user_id);

create index on public.expenses (user_id, date desc);
create index on public.expenses (category_id);
