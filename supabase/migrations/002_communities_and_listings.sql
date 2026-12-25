-- Phase 7 · Step 2 of 5: Categories, Plans, Commission Config, Communities, and Listings with RLS
-- Run after 001_extensions_and_profiles.sql in Supabase SQL Editor.

-- Categories
create table if not exists public.categories (
  id text primary key,
  name text not null,
  short_description text not null,
  typical_daily_price integer not null check (typical_daily_price >= 0)
);

insert into public.categories (id, name, short_description, typical_daily_price) values
  ('power-tools', 'Power Tools', 'Drills, drivers, ladders, and weekend repair kits', 180),
  ('projectors', 'Projectors & AV', 'HD projectors, screens, and portable speakers', 350),
  ('cameras', 'Cameras & Gear', 'Mirrorless bodies, prime lenses, and gimbals', 650),
  ('cleaning', 'Cleaning Machines', 'Pressure washers, sofa cleaners, and steam mops', 280),
  ('travel', 'Travel & Camping', 'Tents, sleeping mats, and roof carriers', 300),
  ('kitchen', 'Kitchen Appliances', 'Stand mixers, slow juicers, and air fryers', 220)
on conflict (id) do nothing;

alter table public.categories enable row level security;
drop policy if exists "Categories readable by everyone" on public.categories;
create policy "Categories readable by everyone" on public.categories for select using (true);
drop policy if exists "Admins manage categories" on public.categories;
create policy "Admins manage categories" on public.categories for all using (public.is_admin());

-- Subscription Plans
create table if not exists public.subscription_plans (
  id text primary key,
  name text not null,
  target_audience text not null,
  monthly_price integer not null check (monthly_price >= 0),
  member_limit integer not null check (member_limit > 0),
  shared_item_limit integer not null check (shared_item_limit > 0),
  features text[] not null default '{}',
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.subscription_plans (id, name, target_audience, monthly_price, member_limit, shared_item_limit, features) values
  ('plan-starter', 'Starter Circle', 'Small lanes & duplex blocks', 0, 25, 15, array['Invite-code access', 'Resident approval queue', 'Shared item calendar']),
  ('plan-society', 'Society Standard', 'Gated apartments up to 150 flats', 1499, 150, 80, array['Unlimited announcements', 'Damage & late log history', 'Priority deposit dispute review']),
  ('plan-campus', 'Large Township', 'Multi-tower townships & RWAs', 3999, 600, 250, array['Multiple resident managers', 'Monthly utilisation report', 'Custom community rules'])
on conflict (id) do nothing;

alter table public.subscription_plans enable row level security;
drop policy if exists "Plans readable by everyone" on public.subscription_plans;
create policy "Plans readable by everyone" on public.subscription_plans for select using (active = true or public.is_admin());
drop policy if exists "Admins manage plans" on public.subscription_plans;
create policy "Admins manage plans" on public.subscription_plans for all using (public.is_admin());

-- Platform Commission Config (rent only — deposits are never commissioned)
create table if not exists public.commission_config (
  id integer primary key check (id = 1),
  default_rate numeric(5,4) not null default 0.1500 check (default_rate >= 0 and default_rate <= 0.4000),
  note text not null default 'Applied to rent only. Refundable security deposits are never commissioned.',
  updated_by text not null default 'system',
  updated_at timestamptz not null default now()
);

insert into public.commission_config (id, default_rate) values (1, 0.1500)
on conflict (id) do nothing;

alter table public.commission_config enable row level security;
drop policy if exists "Commission readable by everyone" on public.commission_config;
create policy "Commission readable by everyone" on public.commission_config for select using (true);
drop policy if exists "Admins update commission" on public.commission_config;
create policy "Admins update commission" on public.commission_config for update using (public.is_admin()) with check (public.is_admin());

-- Communities
create table if not exists public.communities (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) >= 3),
  neighbourhood text not null,
  city text not null default 'Bengaluru',
  invite_code text not null unique check (invite_code ~ '^[A-Z]{3}-[0-9]{4}$'),
  description text not null default '',
  plan_id text not null references public.subscription_plans (id) default 'plan-starter',
  admin_id uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);

create table if not exists public.community_members (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  flat_number text not null,
  role text not null default 'resident' check (role in ('manager', 'resident')),
  status text not null default 'pending' check (status in ('approved', 'pending')),
  joined_at timestamptz not null default now(),
  unique (community_id, user_id)
);

-- Membership security helpers
create or replace function public.is_community_member(target_community uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.community_members
    where community_id = target_community
      and user_id = auth.uid()
      and status = 'approved'
  );
$$;

create or replace function public.is_community_manager(target_community uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.community_members
    where community_id = target_community
      and user_id = auth.uid()
      and role = 'manager'
      and status = 'approved'
  ) or public.is_admin();
$$;

alter table public.communities enable row level security;
drop policy if exists "Communities readable by members or admins" on public.communities;
create policy "Communities readable by members or admins"
  on public.communities for select
  using (public.is_community_member(id) or admin_id = auth.uid() or public.is_admin());
drop policy if exists "Authenticated users create communities" on public.communities;
create policy "Authenticated users create communities"
  on public.communities for insert
  with check (auth.uid() = admin_id);
drop policy if exists "Managers or admins update community" on public.communities;
create policy "Managers or admins update community"
  on public.communities for update
  using (public.is_community_manager(id));

alter table public.community_members enable row level security;
drop policy if exists "Members read own community roster" on public.community_members;
create policy "Members read own community roster"
  on public.community_members for select
  using (user_id = auth.uid() or public.is_community_member(community_id) or public.is_community_manager(community_id));
drop policy if exists "Users request to join community" on public.community_members;
create policy "Users request to join community"
  on public.community_members for insert
  with check (
    auth.uid() = user_id
    and (status = 'pending' or exists (select 1 from public.communities c where c.id = community_id and c.admin_id = auth.uid()))
  );
drop policy if exists "Managers approve or decline members" on public.community_members;
create policy "Managers approve or decline members"
  on public.community_members for update
  using (public.is_community_manager(community_id));
drop policy if exists "Managers remove members" on public.community_members;
create policy "Managers remove members"
  on public.community_members for delete
  using (public.is_community_manager(community_id) or user_id = auth.uid());

-- Announcements
create table if not exists public.community_announcements (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities (id) on delete cascade,
  author_id uuid not null references public.profiles (id),
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);

alter table public.community_announcements enable row level security;
drop policy if exists "Members read announcements" on public.community_announcements;
create policy "Members read announcements"
  on public.community_announcements for select
  using (public.is_community_member(community_id) or public.is_admin());
drop policy if exists "Members post announcements" on public.community_announcements;
create policy "Members post announcements"
  on public.community_announcements for insert
  with check (auth.uid() = author_id and public.is_community_member(community_id));

-- Listings (public vs strict community_only isolation)
create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 3),
  category_id text not null references public.categories (id),
  description text not null,
  specs text[] not null default '{}',
  condition text not null check (condition in ('Like new', 'Good', 'Well used')),
  daily_price integer not null check (daily_price > 0),
  deposit integer not null check (deposit >= 0),
  delivery_available boolean not null default false,
  delivery_fee integer not null default 0 check (delivery_fee >= 0),
  distance_km numeric(4,1) not null default 0.5,
  neighbourhood text not null,
  image_paths text[] not null default '{}',
  visual_key text not null default 'drill',
  status public.listing_status not null default 'pending_approval',
  visibility public.listing_visibility not null default 'public',
  community_id uuid references public.communities (id) on delete cascade,
  blocked_dates date[] not null default '{}',
  rating numeric(2,1) not null default 0,
  review_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((visibility = 'community_only' and community_id is not null) or visibility = 'public')
);

create index if not exists idx_listings_category_status on public.listings (category_id, status, visibility);
create index if not exists idx_listings_community on public.listings (community_id) where visibility = 'community_only';

alter table public.listings enable row level security;

drop policy if exists "Public active or community-scoped listings readable" on public.listings;
create policy "Public active or community-scoped listings readable"
  on public.listings for select
  using (
    public.is_admin()
    or owner_id = auth.uid()
    or (visibility = 'public' and status = 'active')
    or (visibility = 'community_only' and status = 'active' and public.is_community_member(community_id))
  );

drop policy if exists "Owners create listings" on public.listings;
create policy "Owners create listings"
  on public.listings for insert
  with check (
    auth.uid() = owner_id
    and (visibility = 'public' or public.is_community_member(community_id))
  );

drop policy if exists "Owners or admins update listings" on public.listings;
create policy "Owners or admins update listings"
  on public.listings for update
  using (owner_id = auth.uid() or public.is_admin());

drop policy if exists "Owners or admins delete listings" on public.listings;
create policy "Owners or admins delete listings"
  on public.listings for delete
  using (owner_id = auth.uid() or public.is_admin());
