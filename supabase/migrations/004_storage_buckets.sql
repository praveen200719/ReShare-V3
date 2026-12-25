-- Phase 7 · Step 4 of 5: Supabase Storage Buckets & RLS Policies
-- Run after 003_bookings_rpc_and_disputes.sql in Supabase SQL Editor.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('listing-images', 'listing-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('return-photos', 'return-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- listing-images: public read, authenticated users upload under their own UID folder
drop policy if exists "Listing images are publicly readable" on storage.objects;
create policy "Listing images are publicly readable"
  on storage.objects for select
  using (bucket_id = 'listing-images');

drop policy if exists "Users upload own listing images" on storage.objects;
create policy "Users upload own listing images"
  on storage.objects for insert
  with check (
    bucket_id = 'listing-images'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users delete own listing images" on storage.objects;
create policy "Users delete own listing images"
  on storage.objects for delete
  using (
    bucket_id = 'listing-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- return-photos: private bucket (folder path: <booking_id>/<filename>)
drop policy if exists "Participants or admins read return photos" on storage.objects;
create policy "Participants or admins read return photos"
  on storage.objects for select
  using (
    bucket_id = 'return-photos'
    and (
      public.is_admin()
      or exists (
        select 1 from public.bookings b
        where b.id::text = (storage.foldername(name))[1]
          and (b.customer_id = auth.uid() or b.owner_id = auth.uid())
      )
    )
  );

drop policy if exists "Borrowers upload return photos for own bookings" on storage.objects;
create policy "Borrowers upload return photos for own bookings"
  on storage.objects for insert
  with check (
    bucket_id = 'return-photos'
    and exists (
      select 1 from public.bookings b
      where b.id::text = (storage.foldername(name))[1]
        and b.customer_id = auth.uid()
        and b.status in ('accepted', 'handed_over')
    )
  );
