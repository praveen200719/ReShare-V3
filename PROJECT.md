# ReShare — Project Requirements & Phased Plan

ReShare is a neighbourhood peer-to-peer rental platform where residents rent rarely used items (drills, projectors, cameras, cleaning machines) from nearby owners. It reduces wasteful buying and helps owners earn money.

## Core Decisions & Tech Stack
- **Frontend**: React, TypeScript, Vite, Tailwind CSS v4, React Router
- **Backend / Database (Phase 7)**: Node.js server + Supabase (Postgres, Auth, Storage, RLS). **Do not use Firebase.**
- **Currency**: Indian Rupee (`₹`), tabular numerals across all pricing and ledgers.
- **Commission Rule**: 15% platform commission on **rent only** (refundable deposits are never commissioned). Example: `₹200` rent → `₹30` platform commission, `₹170` owner payout.
- **Secrets Policy**: Store keys in the Secrets panel. Only the Supabase URL and publishable key may reach the browser.
- **Payments**: Clearly labelled **Demo payment** flow designed for clean future replacement with Razorpay.

## Design System
- **Palette**: Cool neutral canvas (`#F7F8F7`), white surface cards (`#FFFFFF`), subtle stone borders (`#E2E6E4`), deep charcoal text (`#111917`), secondary slate text (`#4F5B57`), deep spruce teal accent (`#0F5C4E`).
- **Typography**: `Bricolage Grotesque` (display/headings), `DM Sans` (body), `JetBrains Mono` (tabular numerals, invite codes, IDs).
- **UI States**: Consistent loading, empty, and error states across every portal and data view.
- **Navigation**: Clean, mobile-friendly navigation tailored for each portal.

---

## Phased Build Roadmap

### Phase 1: Foundation *(Completed)*
- Save requirements to `PROJECT.md`
- Landing page (hero, how it works, categories, benefits)
- Mock login and signup
- Four portal layouts (Customer, Owner, Community, Admin)
- Demo role switcher (temporary; removed in Phase 7)
- Data types (`src/types/index.ts`) and service layer (`src/services/api.ts`) with realistic mock data

### Phase 2: Customer Portal *(Completed)*
- Search with category, price, distance, and availability filters
- Product detail page with photos, owner rating, daily price, deposit, and calendar
- Booking flow with pickup or delivery and itemized price breakdown
- Demo payment flow (labelled, Razorpay-ready)
- My Bookings, cancellation, returns with photos, reviews, complaints, and profile

### Phase 3: Owner Portal *(Completed)*
- Dashboard with live metrics
- Add, edit, pause, and delete listings
- Availability management
- Accept or reject booking requests
- Handover and return confirmation
- Damage and late reports
- Earnings breakdown with 15% commission on rent only

### Phase 4: Community Portal *(Completed)*
- Create a community and join by invite code
- Resident approval workflow
- Shared items visible and borrowable within the community only
- Borrowing/lending booking calendar and history
- Announcements board and demo subscription plans

### Phase 5: Admin Portal *(Completed)*
- Metrics and charts
- Manage users, listings, bookings, payments, complaints, deposit disputes, and communities
- Approve or block listings
- Configure commission rate for new bookings and manage subscription plans

### Phase 6: Polish *(Completed)*
- Full form validation across all workflows
- Refined 404 page, responsive layout checks, accessibility audit
- End-to-end flow testing
- Write `API_CONTRACT.md`

### Phase 7: Supabase Backend *(Completed — SQL 001–005 ready; live activation uses Supabase Secrets)*
- Step-by-step SQL migrations (`001`–`005`) delivered one step at a time
- Real Supabase Auth wired into `AuthContext` and `AuthPage`
- Supabase Storage service (`listing-images` public, `return-photos` private)
- Row Level Security (RLS) on every table and bucket
- Self-assigned `admin` role blocked via signup trigger and profile update trigger
- Database GiST exclusion constraint (`no_overlapping_active_bookings`) against double bookings
- Server-side price and rent-only commission calculation via `create_booking_with_pricing` RPC and `server.ts`
- Core services route to Supabase when `VITE_SUPABASE_URL` & `VITE_SUPABASE_PUBLISHABLE_KEY` are set, and the demo role switcher hides automatically

### Phase 8: Launch *(Completed)*
- Clearly labelled "Demo payment" ready for Razorpay swap (with exact integration steps in `README.md`)
- In-app notifications bell and popover panel across all four portals (`NotificationsMenu`)
- Security checks passed (no private `VITE_` leaks, no unsafe HTML sinks, RLS & anti-self-admin verified)
- Comprehensive `README.md` with Supabase migration order, Secrets table, Razorpay swap guide, and deployment instructions

---

## Delivery Rules
- Build one phase at a time.
- After each phase: test the build, summarize what works and what is not built yet, then stop until the user says `"continue"`.
- Do not break completed features.
- In Phase 7, provide SQL and setup steps one at a time.
