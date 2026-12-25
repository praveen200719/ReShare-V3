-- Phase 7 · Step 1 of 5: Extensions, Enums, Profiles, and Admin-Role Protection
-- Run this first in Supabase Dashboard → SQL Editor → New query.

create extension if not exists "pgcrypto";
create extension if not exists "btree_gist"; -- Required for double-booking exclusion constraint in Step 3

-- Roles and statuses
do $$ begin
  create type public.user_role as enum ('customer', 'owner', 'community', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.listing_status as enum ('active', 'paused', 'pending_approval', 'blocked');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.listing_visibility as enum ('public', 'community_only');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.booking_status as enum (
    'requested', 'accepted', 'rejected', 'handed_over',
    'returned', 'completed', 'cancelled', 'disputed'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.delivery_method as enum ('pickup', 'delivery');
exception when duplicate_object then null; end $$;

-- Profiles table linked 1:1 to auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 2),
  email text not null unique,
  phone text default '',
  role public.user_role not null default 'customer',
  neighbourhood text not null default 'Indiranagar',
  city text not null default 'Bengaluru',
  verified boolean not null default false,
  suspended boolean not null default false,
  rating numeric(2,1) not null default 0,
  review_count integer not null default 0,
  avatar_initials text not null default 'RS',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Security helper: check if current authenticated user is admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and suspended = false
  );
$$;

-- Trigger: auto-create profile on signup while BLOCKING self-assigned admin role
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
  safe_role public.user_role;
  full_name text;
begin
  requested_role := coalesce(new.raw_user_meta_data ->> 'role', 'customer');
  -- Strictly block self-assigned admin role
  if requested_role in ('customer', 'owner', 'community') then
    safe_role := requested_role::public.user_role;
  else
    safe_role := 'customer'::public.user_role;
  end if;

  full_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1));

  insert into public.profiles (id, name, email, phone, role, neighbourhood, city, avatar_initials)
  values (
    new.id,
    full_name,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    safe_role,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'neighbourhood'), ''), 'Indiranagar'),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'city'), ''), 'Bengaluru'),
    upper(left(regexp_replace(full_name, '\s+', '', 'g'), 2))
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Trigger: block non-admins from escalating role or toggling verified/suspended
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() and current_setting('role', true) <> 'service_role' then
    new.role := old.role;
    new.verified := old.verified;
    new.suspended := old.suspended;
    new.rating := old.rating;
    new.review_count := old.review_count;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists protect_profile_updates on public.profiles;
create trigger protect_profile_updates
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_escalation();

-- Row Level Security
alter table public.profiles enable row level security;

drop policy if exists "Profiles readable by authenticated users" on public.profiles;
create policy "Profiles readable by authenticated users"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin() or suspended = false);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
  on public.profiles for update
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

-- Note: Direct client inserts into profiles are intentionally disallowed.
-- Rows are created solely by the on_auth_user_created trigger above.
