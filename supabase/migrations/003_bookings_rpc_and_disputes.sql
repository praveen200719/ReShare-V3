-- Phase 7 · Step 3 of 5: Bookings, Double-Booking Protection, Server-Side Pricing RPC, Reviews, Disputes & Notifications
-- Run after 002_communities_and_listings.sql in Supabase SQL Editor.

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_code text not null unique default ('BKG-' || floor(10000 + random() * 89999)::text),
  listing_id uuid not null references public.listings (id),
  customer_id uuid not null references public.profiles (id),
  owner_id uuid not null references public.profiles (id),
  community_id uuid references public.communities (id),
  start_date date not null,
  end_date date not null,
  delivery_method public.delivery_method not null default 'pickup',
  status public.booking_status not null default 'requested',
  -- Authoritative server-calculated pricing snapshot (locked per booking)
  days integer not null check (days >= 1),
  daily_price integer not null check (daily_price > 0),
  rent_subtotal integer not null check (rent_subtotal > 0),
  delivery_fee integer not null default 0 check (delivery_fee >= 0),
  deposit integer not null check (deposit >= 0),
  commission_rate numeric(5,4) not null,
  commission_amount integer not null check (commission_amount >= 0),
  owner_payout integer not null check (owner_payout >= 0),
  total_payable integer not null check (total_payable >= 0),
  payment_status text not null default 'demo_paid' check (payment_status in ('pending', 'demo_paid', 'demo_refunded', 'paid', 'refunded')),
  payment_reference text,
  return_photo_paths text[] not null default '{}',
  return_notes text,
  handover_confirmed_at timestamptz,
  return_confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  check (end_date > start_date),
  -- DATABASE-LEVEL PROTECTION AGAINST DOUBLE BOOKINGS
  constraint no_overlapping_active_bookings exclude using gist (
    listing_id with =,
    daterange(start_date, end_date, '[)') with &&
  ) where (status in ('requested', 'accepted', 'handed_over', 'disputed'))
);

create index if not exists idx_bookings_customer on public.bookings (customer_id, created_at desc);
create index if not exists idx_bookings_owner on public.bookings (owner_id, created_at desc);

alter table public.bookings enable row level security;
drop policy if exists "Booking participants or admins read bookings" on public.bookings;
create policy "Booking participants or admins read bookings"
  on public.bookings for select
  using (customer_id = auth.uid() or owner_id = auth.uid() or public.is_admin());

-- Direct client INSERT is intentionally blocked so pricing cannot be forged.
-- Use public.create_booking_with_pricing(...) RPC or the Node.js API server instead.

drop policy if exists "Participants or admins update booking status" on public.bookings;
create policy "Participants or admins update booking status"
  on public.bookings for update
  using (customer_id = auth.uid() or owner_id = auth.uid() or public.is_admin());

-- Server-side atomic booking creation with authoritative rent-only commission math
create or replace function public.create_booking_with_pricing(
  p_listing_id uuid,
  p_start_date date,
  p_end_date date,
  p_delivery_method public.delivery_method,
  p_payment_method text default 'upi'
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_listing public.listings%rowtype;
  v_rate numeric(5,4);
  v_days integer;
  v_rent integer;
  v_delivery integer;
  v_commission integer;
  v_payout integer;
  v_total integer;
  v_booking public.bookings%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_end_date <= p_start_date then
    raise exception 'Return date must be after start date';
  end if;

  select * into v_listing from public.listings where id = p_listing_id for share;
  if not found or v_listing.status <> 'active' then
    raise exception 'Listing is not available for booking';
  end if;

  if v_listing.owner_id = v_user_id then
    raise exception 'You cannot book your own listing';
  end if;

  if v_listing.visibility = 'community_only' and not public.is_community_member(v_listing.community_id) then
    raise exception 'Only approved community members may book this shared item';
  end if;

  if p_delivery_method = 'delivery' and not v_listing.delivery_available then
    raise exception 'Delivery is not offered for this listing';
  end if;

  -- Check owner-blocked dates
  if exists (
    select 1 from unnest(v_listing.blocked_dates) as d
    where d >= p_start_date and d < p_end_date
  ) then
    raise exception 'One or more selected dates are blocked by the owner';
  end if;

  -- Fetch current commission rate (locked onto this booking; deposits never commissioned)
  select default_rate into v_rate from public.commission_config where id = 1;
  v_rate := coalesce(v_rate, 0.1500);

  v_days := (p_end_date - p_start_date);
  v_rent := v_listing.daily_price * v_days;
  v_delivery := case when p_delivery_method = 'delivery' then v_listing.delivery_fee else 0 end;
  v_commission := round(v_rent * v_rate)::integer;
  v_payout := v_rent - v_commission;
  v_total := v_rent + v_delivery + v_listing.deposit;

  insert into public.bookings (
    listing_id, customer_id, owner_id, community_id,
    start_date, end_date, delivery_method, status,
    days, daily_price, rent_subtotal, delivery_fee, deposit,
    commission_rate, commission_amount, owner_payout, total_payable,
    payment_status, payment_reference
  ) values (
    v_listing.id, v_user_id, v_listing.owner_id, v_listing.community_id,
    p_start_date, p_end_date, p_delivery_method, 'requested',
    v_days, v_listing.daily_price, v_rent, v_delivery, v_listing.deposit,
    v_rate, v_commission, v_payout, v_total,
    'demo_paid', 'DEMO-' || upper(left(p_payment_method, 6)) || '-' || floor(10000 + random() * 89999)::text
  ) returning * into v_booking;

  insert into public.notifications (user_id, title, message) values
    (v_user_id, 'Demo booking submitted', 'Request ' || v_booking.booking_code || ' sent for ' || v_listing.title),
    (v_listing.owner_id, 'New booking request', 'New request ' || v_booking.booking_code || ' for ' || v_listing.title);

  return v_booking;
end;
$$;

grant execute on function public.create_booking_with_pricing(uuid, date, date, public.delivery_method, text) to authenticated;

-- Reviews
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  author_id uuid not null references public.profiles (id),
  rating integer not null check (rating between 1 and 5),
  comment text not null check (char_length(trim(comment)) >= 5),
  created_at timestamptz not null default now()
);

alter table public.reviews enable row level security;
drop policy if exists "Reviews readable by everyone" on public.reviews;
create policy "Reviews readable by everyone" on public.reviews for select using (true);
drop policy if exists "Borrowers review completed bookings" on public.reviews;
create policy "Borrowers review completed bookings" on public.reviews for insert
  with check (
    auth.uid() = author_id
    and exists (
      select 1 from public.bookings b
      where b.id = booking_id and b.customer_id = auth.uid() and b.status in ('returned', 'completed')
    )
  );

-- Complaints
create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  raised_by_id uuid not null references public.profiles (id),
  against_id uuid not null references public.profiles (id),
  category text not null check (category in ('damage', 'late_return', 'item_mismatch', 'behaviour', 'other')),
  description text not null check (char_length(trim(description)) >= 10),
  status text not null default 'open' check (status in ('open', 'in_review', 'resolved')),
  created_at timestamptz not null default now()
);

alter table public.complaints enable row level security;
drop policy if exists "Participants or admins read complaints" on public.complaints;
create policy "Participants or admins read complaints" on public.complaints for select
  using (raised_by_id = auth.uid() or against_id = auth.uid() or public.is_admin());
drop policy if exists "Authenticated users create complaints" on public.complaints;
create policy "Authenticated users create complaints" on public.complaints for insert
  with check (auth.uid() = raised_by_id);
drop policy if exists "Admins update complaints" on public.complaints;
create policy "Admins update complaints" on public.complaints for update
  using (public.is_admin());

-- Deposit Disputes
create table if not exists public.deposit_disputes (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  customer_id uuid not null references public.profiles (id),
  owner_id uuid not null references public.profiles (id),
  deposit_amount integer not null check (deposit_amount >= 0),
  claimed_amount integer not null check (claimed_amount >= 0 and claimed_amount <= deposit_amount),
  reason text not null,
  status text not null default 'open' check (status in ('open', 'resolved_refund_customer', 'resolved_pay_owner', 'resolved_split')),
  created_at timestamptz not null default now()
);

alter table public.deposit_disputes enable row level security;
drop policy if exists "Participants or admins read disputes" on public.deposit_disputes;
create policy "Participants or admins read disputes" on public.deposit_disputes for select
  using (customer_id = auth.uid() or owner_id = auth.uid() or public.is_admin());
drop policy if exists "Owners open deposit disputes" on public.deposit_disputes;
create policy "Owners open deposit disputes" on public.deposit_disputes for insert
  with check (auth.uid() = owner_id);
drop policy if exists "Admins resolve disputes" on public.deposit_disputes;
create policy "Admins resolve disputes" on public.deposit_disputes for update
  using (public.is_admin());

-- In-App Notifications (Phase 8 UI hooks into this table)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  message text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user on public.notifications (user_id, read, created_at desc);

alter table public.notifications enable row level security;
drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications" on public.notifications for select using (user_id = auth.uid());
drop policy if exists "Users mark own notifications read" on public.notifications;
create policy "Users mark own notifications read" on public.notifications for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
