-- Phase 7 · Step 5 of 5: Safe RPC Helpers, Manual Admin Promotion & RLS Verification
-- Run after 004_storage_buckets.sql in Supabase SQL Editor.

-- 1. Safe invite-code join RPC (avoids exposing all communities publicly via SELECT)
create or replace function public.join_community_by_invite_code(
  p_invite_code text,
  p_flat_number text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_invite_code, '')));
  v_flat text := upper(trim(coalesce(p_flat_number, '')));
  v_community public.communities%rowtype;
  v_member public.community_members%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if v_code !~ '^[A-Z]{3}-[0-9]{4}$' then
    raise exception 'Invite code must follow the format ABC-1234';
  end if;

  if char_length(v_flat) < 1 then
    raise exception 'Flat or house number is required';
  end if;

  select * into v_community
  from public.communities
  where upper(invite_code) = v_code
  limit 1;

  if not found then
    raise exception 'No community found for that invite code';
  end if;

  if exists (
    select 1 from public.community_members
    where community_id = v_community.id and user_id = v_user_id
  ) then
    raise exception 'You have already joined or requested access to %', v_community.name;
  end if;

  insert into public.community_members (community_id, user_id, flat_number, role, status)
  values (v_community.id, v_user_id, v_flat, 'resident', 'pending')
  returning * into v_member;

  return jsonb_build_object(
    'community_id', v_community.id,
    'community_name', v_community.name,
    'neighbourhood', v_community.neighbourhood,
    'city', v_community.city,
    'member_id', v_member.id,
    'status', v_member.status
  );
end;
$$;

grant execute on function public.join_community_by_invite_code(text, text) to authenticated;

-- 2. Safe unavailable-dates RPC (lets customers see booked dates without exposing borrower data)
create or replace function public.get_listing_unavailable_dates(p_listing_id uuid)
returns date[]
language sql
stable
security definer
set search_path = public
as $$
  with listing_blocked as (
    select unnest(l.blocked_dates) as d
    from public.listings l
    where l.id = p_listing_id
      and (
        l.status = 'active' and l.visibility = 'public'
        or l.owner_id = auth.uid()
        or public.is_admin()
        or (l.visibility = 'community_only' and public.is_community_member(l.community_id))
      )
  ),
  booking_blocked as (
    select generate_series(b.start_date, b.end_date - interval '1 day', interval '1 day')::date as d
    from public.bookings b
    join public.listings l on l.id = b.listing_id
    where b.listing_id = p_listing_id
      and b.status in ('requested', 'accepted', 'handed_over', 'disputed')
      and (
        l.visibility = 'public'
        or l.owner_id = auth.uid()
        or public.is_admin()
        or public.is_community_member(l.community_id)
      )
  )
  select coalesce(array_agg(distinct d order by d), '{}'::date[])
  from (
    select d from listing_blocked
    union
    select d from booking_blocked
  ) combined;
$$;

grant execute on function public.get_listing_unavailable_dates(uuid) to anon, authenticated;

-- 3. Manual-only admin promotion (NEVER allow self-assigned admin role via app signup)
-- Uncomment and replace with your own verified user email, then run once in SQL Editor:
--
-- update public.profiles
-- set role = 'admin', verified = true
-- where email = 'you@example.com';

-- 4. Quick RLS verification checklist queries
-- Verify every table has RLS enabled:
select schemaname, tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename;

-- Verify the GiST double-booking exclusion constraint exists:
select conname, contype
from pg_constraint
where conrelid = 'public.bookings'::regclass
  and conname = 'no_overlapping_active_bookings';

-- Verify storage buckets exist:
select id, name, public, file_size_limit
from storage.buckets
where id in ('listing-images', 'return-photos');
