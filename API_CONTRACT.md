# ReShare API Contract

Version: 1.0 (Phase 6 Specification — Ready for Phase 7 Node.js + Supabase Implementation)

Currency: **INR (`₹`)**  
Authentication: Supabase JWT via `Authorization: Bearer <access_token>`  
Base URL (dev): `/api/v1`

> **Security & Pricing Rules**
> - Clients **never** calculate authoritative prices, commission, or owner payouts. All totals are recomputed server-side inside Node.js / Postgres RPC.
> - **Commission Rule**: Platform commission (default `15%`, configurable by Admin for new bookings only) applies strictly to `rent_subtotal`. Refundable deposits (`deposit`) and delivery fees (`delivery_fee`) are never commissioned.
>   - Example: `rent_subtotal = ₹200` → `commission_amount = ₹30`, `owner_payout = ₹170`.
> - **No Self-Assigned Admin Role**: `POST /auth/signup` accepts `customer | owner | community` only. `admin` role can only be granted via service-role SQL / dashboard.
> - **Double-Booking Protection**: Enforced by Postgres `EXCLUDE USING gist (listing_id WITH =, daterange(start_date, end_date, '[)') WITH &&)` where booking status is active (`requested`, `accepted`, `handed_over`, `disputed`). Overlapping inserts return `409 Conflict`.
> - **Secrets**: Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` may reach the browser. Service-role keys and future Razorpay secrets stay exclusively in server-side env vars.

---

## Standard Error Format
```json
{
  "error": {
    "code": "BOOKING_DATE_CONFLICT",
    "message": "Date 2026-12-30 is already booked or blocked."
  }
}
```
Common status codes: `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `409 Conflict`, `422 Unprocessable Entity`.

---

## 1. Auth & Profiles

### `POST /auth/signup`
Creates a non-admin resident account.
- **Request**:
  ```json
  {
    "name": "Arjun Nair",
    "email": "arjun@example.com",
    "phone": "+91 98450 22104",
    "neighbourhood": "Indiranagar",
    "city": "Bengaluru",
    "role": "customer"
  }
  ```
- **Validation**: `role` must be one of `customer | owner | community` (reject `admin` with `403`).
- **Response `201`**: `{ "user": Profile }`

### `GET /me`
Returns authenticated user profile.

### `PATCH /me`
Updates `name`, `phone`, `neighbourhood`, `city`. Role and `verified` fields are ignored/rejected.

---

## 2. Categories & Listings

### `GET /categories`
Public. Returns all item categories.

### `GET /listings`
Public search (returns **only** `visibility = 'public'` and `status = 'active'` unless authenticated as owner/admin).
- **Query params**: `query`, `category`, `maxPrice`, `maxDistanceKm`, `availableOnly`, `sort` (`distance | price_low | price_high | rating`).

### `GET /listings/:id`
Returns single listing detail, specs, reviews, and unavailable date array (`unavailableDates: string[]`). Returns `403` if `community_only` and caller is not an approved member of that community.

### `POST /listings` *(Owner / Community)*
Creates a listing. Image uploads use signed Supabase Storage URLs (`listing-images` bucket).
- **Request**: `title`, `category`, `description`, `specs[]`, `condition`, `dailyPrice`, `deposit`, `deliveryAvailable`, `deliveryFee`, `visibility`, `communityId?`, `imagePaths[]`.

### `PATCH /listings/:id` *(Owner of listing)*
Edits listing metadata, pricing, or `blockedDates[]`.

### `PATCH /listings/:id/status` *(Owner: `active | paused`; Admin: `active | paused | blocked`)*
Pauses, resumes, approves, or blocks a listing.

### `DELETE /listings/:id` *(Owner of listing)*
Returns `409 Conflict` if active/pending bookings exist on the listing.

---

## 3. Bookings & Demo Payments

### `POST /bookings` *(Customer / Approved Community Member)*
Server-side transaction that:
1. Checks listing availability and community membership (if `community_only`).
2. Checks date overlap (`409 Conflict` on overlap).
3. Computes authoritative `pricing`:
   ```ts
   days = dateDiffDays(startDate, endDate);
   rentSubtotal = listing.dailyPrice * days;
   deliveryFee = deliveryMethod === 'delivery' ? listing.deliveryFee : 0;
   commissionAmount = Math.round(rentSubtotal * currentCommissionRate);
   ownerPayout = rentSubtotal - commissionAmount;
   totalPayable = rentSubtotal + deliveryFee + listing.deposit;
   ```
4. Records demo payment (`payment_status = 'demo_paid'`, `payment_reference = 'DEMO-...'`). Future Razorpay swap creates an order at `POST /payments/razorpay/order` and verifies webhook signature before confirming booking.
- **Request**:
  ```json
  {
    "listingId": "lst-1",
    "startDate": "2026-12-30",
    "endDate": "2026-12-31",
    "deliveryMethod": "pickup",
    "paymentMethod": "upi"
  }
  ```
- **Response `201`**: `{ "booking": Booking }`

### `GET /bookings/mine` *(Customer)*
Returns caller's customer bookings ordered by newest.

### `GET /bookings/owner` *(Owner)*
Returns bookings for items owned by caller.

### `POST /bookings/:id/cancel` *(Customer)*
Allowed when status is `requested` or `accepted`. Marks `status = 'cancelled'`, `payment_status = 'demo_refunded'`.

### `POST /bookings/:id/accept` *(Owner)*
Transitions `requested → accepted`.

### `POST /bookings/:id/reject` *(Owner)*
Transitions `requested → rejected`, marks `payment_status = 'demo_refunded'`.

### `POST /bookings/:id/handover` *(Owner)*
Transitions `accepted → handed_over`, stamps `handover_confirmed_at`.

### `POST /bookings/:id/return` *(Customer)*
Uploads 1–4 return condition photos to Supabase Storage (`return-photos` bucket), stores `return_notes`, transitions `handed_over → returned`.

### `POST /bookings/:id/complete` *(Owner)*
Transitions `returned | handed_over → completed`, releases refundable security deposit.

---

## 4. Reviews, Complaints & Deposit Disputes

### `POST /bookings/:id/reviews` *(Customer)*
One review per completed/returned booking. Recomputes listing average rating server-side.

### `POST /complaints` *(Authenticated participant)*
Creates a complaint linked to a booking (`damage | late_return | item_mismatch | behaviour | other`).

### `POST /owner/reports` *(Owner)*
Logs a damage or late-return complaint; if `claimedAmount > 0` (must be `<= deposit`), opens a `deposit_disputes` row and transitions the booking to `disputed`.

---

## 5. Communities

### `GET /communities` *(Authenticated)*
Lists communities the caller belongs to (or all for Admin).

### `POST /communities` *(Authenticated)*
Creates a new community with unique invite code (`XXX-NNNN`), assigns default `Starter Circle` plan, adds creator as `approved` manager.

### `POST /communities/join` *(Authenticated)*
- **Request**: `{ "inviteCode": "PML-9034", "flatNumber": "A-502" }`
- Creates a `pending` `community_members` record.

### `POST /communities/:id/members/:memberId/approve` *(Community manager)*
Marks resident `approved` and increments member count.

### `POST /communities/:id/members/:memberId/decline` *(Community manager)*
Removes pending request.

### `GET /communities/:id/items` *(Approved member only)*
Returns `community_only` items strictly belonging to `:id`.

### `GET /communities/:id/bookings` *(Approved member only)*
Returns reservation calendar rows and history for `:id`.

### `POST /communities/:id/announcements` *(Approved member / Manager)*
Posts a new community notice.

### `POST /communities/:id/plan` *(Community manager — Demo)*
Assigns a demo subscription plan.

---

## 6. Admin Endpoints *(Admin role strictly verified via RLS + JWT claim)*

| Method & Path | Description |
| :--- | :--- |
| `GET /admin/overview` | Aggregate KPIs, rent volume, rent-only revenue, held deposits |
| `GET /admin/charts` | Category counts, booking status breakdown, top item rent vs fee |
| `GET /admin/users` | Paginated user list |
| `PATCH /admin/users/:id` | Toggle `verified` or `suspended` (cannot suspend admins) |
| `GET /admin/listings` | All listings across public & community visibility |
| `PATCH /admin/listings/:id/status` | Approve (`active`), pause, or block listing |
| `GET /admin/bookings` | Full booking & demo payment ledger |
| `PATCH /admin/complaints/:id` | Update status (`open | in_review | resolved`) |
| `POST /admin/disputes/:id/resolve` | `resolved_refund_customer | resolved_split | resolved_pay_owner`; marks booking `completed` |
| `GET /admin/settings/commission` | Fetch active commission config |
| `PATCH /admin/settings/commission` | Update rate (`0%–40%`) strictly for **new** bookings |
| `PATCH /admin/plans/:id` | Update subscription plan pricing, limits, and active flag |

---

## 7. Notifications (Phase 8)
- `GET /notifications` — returns caller's unread and recent in-app notifications.
- `PATCH /notifications/:id/read` — marks notification as read.
