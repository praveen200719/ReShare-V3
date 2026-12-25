# ReShare — Neighbourhood Peer-to-Peer Rental Platform

ReShare lets neighbours rent rarely used gear (power tools, projectors, cameras, cleaning machines, travel & kitchen items) from nearby owners in **Indian Rupees (`₹`)**.

- **Four portals**: Customer, Owner, Community (invite-only resident circles), and Admin
- **Commission rule**: Platform commission (default **15%**) applies strictly to **rent only**. Refundable security deposits and delivery fees are never commissioned (e.g., `₹200` rent + `₹1,000` deposit → `₹30` fee, `₹170` owner payout, `₹1,200` total payable)
- **Rate lock**: Admin commission changes apply to **new bookings only**; existing bookings keep their locked rate snapshot
- **Community isolation**: Community-only items are hidden from public neighbourhood search and accessible only to approved members
- **Payments**: Clearly labelled **Demo payment** flow ready for Razorpay replacement

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router
- **Backend Server**: Node.js + Express (`server.ts`) serving `/api/v1/*` and Vite middleware in dev / static `dist/` in prod
- **Database & Auth**: Supabase (Postgres, Auth, Storage, Row Level Security, GiST double-booking constraint)

---

## Quick Start (Local Development)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` (or configure keys in your host's Secrets panel):
   ```bash
   cp .env.example .env
   ```
3. Start the Express + Vite development server on port `3000`:
   ```bash
   npm run dev
   ```
4. Type-check and build for production:
   ```bash
   npm run lint
   npm run build
   ```

> **Preview mode vs. Live Supabase mode**: When `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are unset, ReShare runs in preview mode with local mock data and a temporary role switcher. As soon as both browser keys are configured, ReShare switches to real Supabase Auth, Postgres, RPCs, and Storage, and automatically hides the role switcher and quick-fill demo accounts.

---

## Environment Variables & Secrets

| Variable | Exposure | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Browser-safe | Your Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser-safe | Your Supabase publishable (`anon`) key |
| `SUPABASE_URL` | Server-only | Supabase project URL for `server.ts` |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only | Service role key used strictly on the server |
| `PORT` | Server-only | HTTP port (defaults to `3000`) |

Never prefix `SUPABASE_SERVICE_ROLE_KEY` or any payment secret with `VITE_`.

---

## Supabase Database Setup (Run in Order)

Execute these SQL files inside **Supabase Dashboard → SQL Editor → New query**, in exact numerical order:

1. `supabase/migrations/001_extensions_and_profiles.sql` — Extensions (`pgcrypto`, `btree_gist`), enums, `profiles`, `is_admin()`, signup trigger blocking self-assigned `admin` role, and privilege-escalation guard.
2. `supabase/migrations/002_communities_and_listings.sql` — `categories`, `subscription_plans`, `commission_config`, `communities`, `community_members`, `community_announcements`, `listings`, and strict RLS including `community_only` isolation.
3. `supabase/migrations/003_bookings_rpc_and_disputes.sql` — `bookings` with GiST exclusion constraint `no_overlapping_active_bookings`, atomic `create_booking_with_pricing(...)` RPC, `reviews`, `complaints`, `deposit_disputes`, and `notifications`.
4. `supabase/migrations/004_storage_buckets.sql` — Public `listing-images` bucket (scoped by user UID folder) and private `return-photos` bucket (scoped to booking participants and admins).
5. `supabase/migrations/005_admin_bootstrap_and_rls_checks.sql` — Safe `join_community_by_invite_code(...)` and `get_listing_unavailable_dates(...)` RPCs, manual admin promotion template, and RLS verification queries.

### Promoting the First Admin

Self-assigned `admin` roles are blocked on both the client and database trigger. After signing up with your own account, promote it manually in the Supabase SQL Editor:

```sql
update public.profiles
set role = 'admin', verified = true
where email = 'you@example.com';
```

---

## API Endpoints (`server.ts`)

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/health` | Server health, Supabase server config status, and payment mode |
| `POST` | `/api/v1/pricing/calculate` | Server-side rent-only commission & total calculation |
| `POST` | `/api/v1/payments/demo` | Demo payment confirmation reference (Razorpay swap point) |

Full planned REST/RPC contract is documented in `API_CONTRACT.md`.

---

## Replacing Demo Payments with Razorpay

All checkout actions currently create clearly labelled **Demo payment** references (`DEMO-UPI-xxxxx`, `DEMO-CARD-xxxxx`). To enable live Razorpay payments:

1. Add server-only secrets:
   - `RAZORPAY_KEY_ID`
   - `RAZORPAY_KEY_SECRET`
   - `RAZORPAY_WEBHOOK_SECRET`
   - (And `VITE_RAZORPAY_KEY_ID` for the public Checkout SDK only.)
2. Replace `POST /api/v1/payments/demo` in `server.ts` with:
   - `POST /api/v1/payments/razorpay/order` — calls Razorpay Orders API using the server-calculated `totalPayable * 100` (paise).
   - `POST /api/v1/payments/razorpay/verify` — verifies `razorpay_signature` using HMAC-SHA256 (`order_id|payment_id`) with `RAZORPAY_KEY_SECRET`.
   - `POST /api/v1/payments/razorpay/webhook` — validates `X-Razorpay-Signature` with `RAZORPAY_WEBHOOK_SECRET` on the raw request body before updating `bookings.payment_status` to `'paid'` or `'refunded'`.
3. Update the checkout button in `CustomerProductPage.tsx` (and `CommunitySharedItemsView.tsx`) to open the Razorpay Checkout modal with the server-returned `order_id`.

---

## Deployment

Build the frontend bundle and run `server.ts`:

```bash
npm run build
NODE_ENV=production npx tsx server.ts
```

If your runtime executes TypeScript directly (e.g., Node 22+ with strip-types), `npm start` runs `node server.ts`. Ensure port `3000` (or `process.env.PORT`) is exposed and all Supabase environment variables are configured in your hosting provider's Secrets panel.

---

## Launch Security Checklist

- [x] Browser bundle contains only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (no service-role key or private secrets).
- [x] Self-assigned `admin` role blocked in signup form, client service, and Postgres `on_auth_user_created` / `protect_profile_updates` triggers.
- [x] Row Level Security (RLS) enabled on every table and Storage bucket in migrations `001`–`005`.
- [x] Double bookings prevented at the database level via GiST exclusion constraint `no_overlapping_active_bookings`.
- [x] Commission calculated server-side on **rent only** (refundable deposits excluded) and locked per booking.
- [x] Community-only listings hidden from public search and protected by `is_community_member(...)`.
- [x] Image uploads validate MIME type (`jpeg`/`png`/`webp`), size (`≤ 5 MB`), and sanitize filenames.
- [x] Dynamic media URLs checked against safe schemes; no `dangerouslySetInnerHTML`, `innerHTML`, or `eval`.
- [x] HTTP security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`) set on Express responses.
- [x] Demo role switcher and quick-fill demo accounts automatically disabled when Supabase Auth is active.
