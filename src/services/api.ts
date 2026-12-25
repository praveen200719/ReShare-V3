import {
  CATEGORIES,
  DEMO_USERS,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_BOOKINGS,
  INITIAL_COMMISSION,
  INITIAL_COMMUNITIES,
  INITIAL_COMMUNITY_MEMBERS,
  INITIAL_COMPLAINTS,
  INITIAL_DISPUTES,
  INITIAL_LISTINGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PLANS,
  INITIAL_REVIEWS,
} from '../data/mockData';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  supabaseAdminService,
  supabaseBookingService,
  supabaseCommunityService,
  supabaseListingService,
  supabaseNotificationService,
} from './supabaseServices';
import type {
  AppNotification,
  Booking,
  Category,
  CommissionConfig,
  Community,
  CommunityAnnouncement,
  CommunityMember,
  Complaint,
  DeliveryMethod,
  DepositDispute,
  Listing,
  ListingFilters,
  PriceBreakdown,
  Review,
  SubscriptionPlan,
  User,
  UserRole,
} from '../types';

const STORAGE_KEY = 'reshare_phase1_mock_db_v1';

interface MockDatabase {
  users: User[];
  listings: Listing[];
  bookings: Booking[];
  reviews: Review[];
  complaints: Complaint[];
  disputes: DepositDispute[];
  communities: Community[];
  communityMembers: CommunityMember[];
  announcements: CommunityAnnouncement[];
  plans: SubscriptionPlan[];
  commission: CommissionConfig;
  notifications: AppNotification[];
}

function getDefaultDb(): MockDatabase {
  return {
    users: [...DEMO_USERS],
    listings: [...INITIAL_LISTINGS],
    bookings: [...INITIAL_BOOKINGS],
    reviews: [...INITIAL_REVIEWS],
    complaints: [...INITIAL_COMPLAINTS],
    disputes: [...INITIAL_DISPUTES],
    communities: [...INITIAL_COMMUNITIES],
    communityMembers: [...INITIAL_COMMUNITY_MEMBERS],
    announcements: [...INITIAL_ANNOUNCEMENTS],
    plans: [...INITIAL_PLANS],
    commission: { ...INITIAL_COMMISSION },
    notifications: [...INITIAL_NOTIFICATIONS],
  };
}

function loadDb(): MockDatabase {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultDb();
    return { ...getDefaultDb(), ...(JSON.parse(raw) as Partial<MockDatabase>) };
  } catch {
    return getDefaultDb();
  }
}

function saveDb(db: MockDatabase): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors in demo mode
  }
}

let db: MockDatabase = typeof window !== 'undefined' ? loadDb() : getDefaultDb();

function delay(ms = 180): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Formats any number as Indian Rupee without decimals unless non-zero */
export function formatINR(amount: number): string {
  const isWhole = Number.isInteger(amount);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Computes itemized rental pricing.
 * Commission (default 15%) applies strictly to rent subtotal only.
 * Refundable deposit and delivery fee are excluded from commission.
 * Example: ₹200 rent → ₹30 commission, ₹170 owner payout.
 */
export function calculatePricing(
  dailyPrice: number,
  days: number,
  deposit: number,
  deliveryMethod: DeliveryMethod,
  deliveryFee: number,
  commissionRate = db.commission.defaultRate
): PriceBreakdown {
  const validDays = Math.max(1, Math.round(days));
  const rentSubtotal = dailyPrice * validDays;
  const appliedDelivery = deliveryMethod === 'delivery' ? deliveryFee : 0;
  const commissionAmount = Math.round(rentSubtotal * commissionRate);
  const ownerPayout = rentSubtotal - commissionAmount;
  const totalPayable = rentSubtotal + appliedDelivery + deposit;

  return {
    days: validDays,
    dailyPrice,
    rentSubtotal,
    deliveryFee: appliedDelivery,
    deposit,
    commissionRate,
    commissionAmount,
    ownerPayout,
    totalPayable,
  };
}

export const authService = {
  async listDemoAccounts(): Promise<User[]> {
    await delay(80);
    return db.users.filter((u) =>
      ['usr-customer-1', 'usr-owner-1', 'usr-community-1', 'usr-admin-1'].includes(u.id)
    );
  },

  async login(email: string, _password: string): Promise<User> {
    await delay(220);
    const normalized = email.trim().toLowerCase();
    const existing = db.users.find((u) => u.email.toLowerCase() === normalized);
    if (!existing) {
      throw new Error('No demo account found for that email. Try one of the quick-fill demo accounts below.');
    }
    return existing;
  },

  async signup(input: {
    name: string;
    email: string;
    phone: string;
    neighbourhood: string;
    role: Exclude<UserRole, 'admin'>;
  }): Promise<User> {
    await delay(240);
    const normalized = input.email.trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === normalized)) {
      throw new Error('An account with this email already exists. Please sign in instead.');
    }
    const initials = input.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');

    const user: User = {
      id: `usr-${Date.now()}`,
      name: input.name.trim(),
      email: normalized,
      phone: input.phone.trim(),
      role: input.role,
      neighbourhood: input.neighbourhood.trim() || 'Indiranagar',
      city: 'Bengaluru',
      verified: false,
      rating: 0,
      reviewCount: 0,
      joinedAt: new Date().toISOString().slice(0, 10),
      avatarInitials: initials || 'RS',
      communityIds: [],
    };
    db = { ...db, users: [user, ...db.users] };
    saveDb(db);
    return user;
  },

  async getUserByRole(role: UserRole): Promise<User> {
    await delay(60);
    return (
      db.users.find((u) => u.role === role) ?? {
        ...DEMO_USERS[0],
        role,
      }
    );
  },

  async updateProfile(
    userId: string,
    updates: Pick<User, 'name' | 'phone' | 'neighbourhood' | 'city'>
  ): Promise<User> {
    await delay(180);
    const trimmedName = updates.name.trim();
    if (trimmedName.length < 2) {
      throw new Error('Name must be at least 2 characters.');
    }
    const idx = db.users.findIndex((u) => u.id === userId);
    const initials = trimmedName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');

    const baseUser: User = idx >= 0 ? db.users[idx] : { ...DEMO_USERS[0], id: userId };
    const updated: User = {
      ...baseUser,
      name: trimmedName,
      phone: updates.phone.trim(),
      neighbourhood: updates.neighbourhood.trim(),
      city: updates.city.trim() || 'Bengaluru',
      avatarInitials: initials || baseUser.avatarInitials,
    };

    if (idx >= 0) {
      const nextUsers = [...db.users];
      nextUsers[idx] = updated;
      db = { ...db, users: nextUsers };
    } else {
      db = { ...db, users: [updated, ...db.users] };
    }
    saveDb(db);
    return updated;
  },
};

function expandDateRange(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  const current = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(current.getTime()) || Number.isNaN(end.getTime())) return dates;
  while (current <= end) {
    dates.push(current.toISOString().slice(0, 10));
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

export const listingService = {
  async getCategories(): Promise<Category[]> {
    if (isSupabaseConfigured) {
      return supabaseListingService.getCategories();
    }
    await delay(80);
    return CATEGORIES;
  },

  async getListings(filters: ListingFilters = {}): Promise<Listing[]> {
    if (isSupabaseConfigured) {
      return supabaseListingService.getListings(filters);
    }
    await delay(140);
    return db.listings.filter((item) => {
      if (filters.visibility && item.visibility !== filters.visibility) return false;
      if (filters.communityId && item.communityId !== filters.communityId) return false;
      if (!filters.communityId && item.visibility === 'community_only') return false;
      if (filters.category && filters.category !== 'all' && item.category !== filters.category) return false;
      if (filters.maxPrice !== undefined && item.dailyPrice > filters.maxPrice) return false;
      if (filters.maxDistanceKm !== undefined && item.distanceKm > filters.maxDistanceKm) return false;
      if (filters.availableOnly && item.status !== 'active') return false;
      if (filters.query) {
        const q = filters.query.toLowerCase();
        const hay = `${item.title} ${item.description} ${item.neighbourhood}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  },

  async getOwnerListings(ownerId: string): Promise<Listing[]> {
    if (isSupabaseConfigured) {
      return supabaseListingService.getOwnerListings(ownerId);
    }
    await delay(120);
    return db.listings.filter((item) => item.ownerId === ownerId);
  },

  async getAllListingsAdmin(): Promise<Listing[]> {
    if (isSupabaseConfigured) {
      return supabaseListingService.getListings({ visibility: 'public' });
    }
    await delay(120);
    return [...db.listings];
  },

  async getListingById(id: string): Promise<Listing | null> {
    if (isSupabaseConfigured) {
      return supabaseListingService.getListingById(id);
    }
    await delay(100);
    return db.listings.find((item) => item.id === id) ?? null;
  },

  async getReviews(listingId: string): Promise<Review[]> {
    await delay(80);
    return db.reviews
      .filter((r) => r.listingId === listingId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getReviewsByAuthor(authorId: string): Promise<Review[]> {
    await delay(60);
    return db.reviews.filter((r) => r.authorId === authorId);
  },

  async addReview(input: {
    bookingId: string;
    listingId: string;
    authorId: string;
    authorName: string;
    rating: number;
    comment: string;
  }): Promise<Review> {
    await delay(180);
    if (input.rating < 1 || input.rating > 5) {
      throw new Error('Please choose a rating between 1 and 5 stars.');
    }
    if (input.comment.trim().length < 5) {
      throw new Error('Please write at least a short sentence in your review.');
    }
    if (db.reviews.some((r) => r.bookingId === input.bookingId && r.authorId === input.authorId)) {
      throw new Error('You have already reviewed this booking.');
    }

    const review: Review = {
      id: `rev-${Date.now()}`,
      bookingId: input.bookingId,
      listingId: input.listingId,
      authorId: input.authorId,
      authorName: input.authorName,
      rating: input.rating,
      comment: input.comment.trim(),
      createdAt: new Date().toISOString().slice(0, 10),
    };

    const nextReviews = [review, ...db.reviews];
    const listingReviews = nextReviews.filter((r) => r.listingId === input.listingId);
    const avgRating =
      listingReviews.reduce((sum, r) => sum + r.rating, 0) / Math.max(1, listingReviews.length);

    const nextListings = db.listings.map((item) =>
      item.id === input.listingId
        ? {
            ...item,
            rating: Number(avgRating.toFixed(1)),
            reviewCount: Math.max(item.reviewCount + 1, listingReviews.length),
          }
        : item
    );

    db = { ...db, reviews: nextReviews, listings: nextListings };
    saveDb(db);
    return review;
  },

  async createListing(
    owner: User,
    input: {
      title: string;
      category: Listing['category'];
      description: string;
      specs: string[];
      condition: Listing['condition'];
      dailyPrice: number;
      deposit: number;
      deliveryAvailable: boolean;
      deliveryFee: number;
      visibility: Listing['visibility'];
      communityId?: string;
      imageUrl?: string;
      visualKey: Listing['visualKey'];
    }
  ): Promise<Listing> {
    if (isSupabaseConfigured) {
      return supabaseListingService.createListing(owner, input);
    }
    await delay(200);
    if (input.title.trim().length < 3) {
      throw new Error('Listing title must be at least 3 characters.');
    }
    if (input.dailyPrice <= 0) {
      throw new Error('Daily rent must be greater than ₹0.');
    }
    if (input.deposit < 0) {
      throw new Error('Deposit cannot be negative.');
    }

    const listing: Listing = {
      id: `lst-${Date.now()}`,
      ownerId: owner.id,
      ownerName: owner.name,
      ownerRating: owner.rating || 4.8,
      ownerReviews: owner.reviewCount || 0,
      title: input.title.trim(),
      category: input.category,
      description: input.description.trim(),
      specs: input.specs.filter((s) => s.trim().length > 0),
      condition: input.condition,
      dailyPrice: Math.round(input.dailyPrice),
      deposit: Math.round(input.deposit),
      deliveryAvailable: input.deliveryAvailable,
      deliveryFee: input.deliveryAvailable ? Math.max(0, Math.round(input.deliveryFee)) : 0,
      distanceKm: 0.5,
      neighbourhood: owner.neighbourhood || 'Indiranagar',
      imageUrl: input.imageUrl,
      visualKey: input.visualKey,
      status: 'active',
      visibility: input.visibility,
      communityId: input.visibility === 'community_only' ? input.communityId || owner.communityIds[0] || 'com-1' : undefined,
      blockedDates: [],
      rating: 0,
      reviewCount: 0,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    db = { ...db, listings: [listing, ...db.listings] };
    saveDb(db);
    return listing;
  },

  async updateListing(
    listingId: string,
    ownerId: string,
    updates: Partial<
      Pick<
        Listing,
        | 'title'
        | 'category'
        | 'description'
        | 'specs'
        | 'condition'
        | 'dailyPrice'
        | 'deposit'
        | 'deliveryAvailable'
        | 'deliveryFee'
        | 'visibility'
        | 'communityId'
        | 'imageUrl'
        | 'visualKey'
        | 'blockedDates'
      >
    >
  ): Promise<Listing> {
    await delay(180);
    const existing = db.listings.find((item) => item.id === listingId && item.ownerId === ownerId);
    if (!existing) {
      throw new Error('Listing not found or you do not have permission to edit it.');
    }
    const updated: Listing = {
      ...existing,
      ...updates,
      deliveryFee:
        updates.deliveryAvailable === false
          ? 0
          : updates.deliveryFee !== undefined
            ? Math.max(0, Math.round(updates.deliveryFee))
            : existing.deliveryFee,
    };
    db = {
      ...db,
      listings: db.listings.map((item) => (item.id === listingId ? updated : item)),
    };
    saveDb(db);
    return updated;
  },

  async toggleListingStatus(listingId: string, ownerId: string): Promise<Listing> {
    await delay(140);
    const existing = db.listings.find((item) => item.id === listingId && item.ownerId === ownerId);
    if (!existing) {
      throw new Error('Listing not found.');
    }
    if (existing.status === 'blocked') {
      throw new Error('Blocked listings can only be re-enabled by an admin.');
    }
    const nextStatus: Listing['status'] = existing.status === 'active' ? 'paused' : 'active';
    const updated: Listing = { ...existing, status: nextStatus };
    db = {
      ...db,
      listings: db.listings.map((item) => (item.id === listingId ? updated : item)),
    };
    saveDb(db);
    return updated;
  },

  async deleteListing(listingId: string, ownerId: string): Promise<void> {
    await delay(160);
    const existing = db.listings.find((item) => item.id === listingId && item.ownerId === ownerId);
    if (!existing) {
      throw new Error('Listing not found.');
    }
    const hasActiveBooking = db.bookings.some(
      (b) =>
        b.listingId === listingId &&
        ['requested', 'accepted', 'handed_over', 'disputed'].includes(b.status)
    );
    if (hasActiveBooking) {
      throw new Error('Cannot delete a listing with active or pending bookings. Pause it instead.');
    }
    db = {
      ...db,
      listings: db.listings.filter((item) => item.id !== listingId),
    };
    saveDb(db);
  },

  async updateBlockedDates(listingId: string, ownerId: string, blockedDates: string[]): Promise<Listing> {
    return this.updateListing(listingId, ownerId, {
      blockedDates: Array.from(new Set(blockedDates)).sort(),
    });
  },
};

export const bookingService = {
  async getByCustomer(customerId: string): Promise<Booking[]> {
    if (isSupabaseConfigured) {
      return supabaseBookingService.getByCustomer(customerId);
    }
    await delay(120);
    return db.bookings
      .filter((b) => b.customerId === customerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
  },

  async getByOwner(ownerId: string): Promise<Booking[]> {
    if (isSupabaseConfigured) {
      return supabaseBookingService.getByOwner(ownerId);
    }
    await delay(120);
    return db.bookings
      .filter((b) => b.ownerId === ownerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
  },

  async getAll(): Promise<Booking[]> {
    await delay(120);
    return [...db.bookings];
  },

  async getUnavailableDates(listingId: string): Promise<string[]> {
    if (isSupabaseConfigured) {
      return supabaseBookingService.getUnavailableDates(listingId);
    }
    await delay(60);
    const listing = db.listings.find((item) => item.id === listingId);
    const set = new Set<string>(listing?.blockedDates ?? []);
    const activeStatuses = new Set(['requested', 'accepted', 'handed_over', 'disputed']);

    for (const booking of db.bookings) {
      if (booking.listingId === listingId && activeStatuses.has(booking.status)) {
        // End date is return morning; treat startDate through day before endDate (or startDate if same day) as booked
        const range = expandDateRange(booking.startDate, booking.endDate);
        if (range.length > 1) {
          range.slice(0, -1).forEach((d) => set.add(d));
        } else {
          range.forEach((d) => set.add(d));
        }
      }
    }
    return Array.from(set).sort();
  },

  async createBooking(input: {
    listingId: string;
    customer: User;
    startDate: string;
    endDate: string;
    deliveryMethod: DeliveryMethod;
    paymentMethodLabel: string;
  }): Promise<Booking> {
    if (isSupabaseConfigured) {
      return supabaseBookingService.createBooking(input);
    }
    await delay(260);
    const listing = db.listings.find((item) => item.id === input.listingId);
    if (!listing) {
      throw new Error('Listing not found.');
    }
    if (listing.status !== 'active') {
      throw new Error('This item is currently unavailable for booking.');
    }
    if (input.deliveryMethod === 'delivery' && !listing.deliveryAvailable) {
      throw new Error('This owner only offers local pickup for this item.');
    }

    const start = new Date(`${input.startDate}T00:00:00`);
    const end = new Date(`${input.endDate}T00:00:00`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      throw new Error('Return date must be at least 1 day after the start date.');
    }

    const days = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    const unavailable = new Set(await this.getUnavailableDates(listing.id));
    const requestedNights = expandDateRange(input.startDate, input.endDate).slice(0, -1);
    const conflict = requestedNights.find((d) => unavailable.has(d));
    if (conflict) {
      throw new Error(`Date ${conflict} is already booked or blocked. Please pick open dates.`);
    }

    const pricing = calculatePricing(
      listing.dailyPrice,
      days,
      listing.deposit,
      input.deliveryMethod,
      listing.deliveryFee,
      db.commission.defaultRate
    );

    const refNum = Math.floor(10000 + Math.random() * 89999);
    const booking: Booking = {
      id: `BKG-${Math.floor(2050 + Math.random() * 7900)}`,
      listingId: listing.id,
      listingTitle: listing.title,
      customerId: input.customer.id,
      customerName: input.customer.name,
      ownerId: listing.ownerId,
      ownerName: listing.ownerName,
      communityId: listing.communityId,
      startDate: input.startDate,
      endDate: input.endDate,
      deliveryMethod: input.deliveryMethod,
      status: 'requested',
      pricing,
      paymentStatus: 'demo_paid',
      paymentReference: `DEMO-${input.paymentMethodLabel.toUpperCase()}-${refNum}`,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    const notifications: AppNotification[] = [
      {
        id: `ntf-${Date.now()}-c`,
        userId: input.customer.id,
        title: 'Demo booking submitted',
        message: `Your request for ${listing.title} (${booking.id}) has been sent to ${listing.ownerName}.`,
        read: false,
        createdAt: booking.createdAt,
      },
      {
        id: `ntf-${Date.now()}-o`,
        userId: listing.ownerId,
        title: 'New booking request',
        message: `${input.customer.name} requested ${listing.title} for ${days} day${days > 1 ? 's' : ''}.`,
        read: false,
        createdAt: booking.createdAt,
      },
    ];

    db = {
      ...db,
      bookings: [booking, ...db.bookings],
      notifications: [...notifications, ...db.notifications],
    };
    saveDb(db);
    return booking;
  },

  async cancelBooking(bookingId: string, customerId: string): Promise<Booking> {
    if (isSupabaseConfigured) {
      return supabaseBookingService.updateStatus(bookingId, {
        status: 'cancelled',
        payment_status: 'demo_refunded',
      });
    }
    await delay(180);
    const booking = db.bookings.find((b) => b.id === bookingId && b.customerId === customerId);
    if (!booking) {
      throw new Error('Booking not found.');
    }
    if (!['requested', 'accepted'].includes(booking.status)) {
      throw new Error('Only pending or accepted bookings can be cancelled.');
    }
    const updated: Booking = {
      ...booking,
      status: 'cancelled',
      paymentStatus: 'demo_refunded',
    };
    db = {
      ...db,
      bookings: db.bookings.map((b) => (b.id === bookingId ? updated : b)),
    };
    saveDb(db);
    return updated;
  },

  async submitReturn(
    bookingId: string,
    customerId: string,
    input: { photos: string[]; notes: string }
  ): Promise<Booking> {
    if (isSupabaseConfigured) {
      return supabaseBookingService.updateStatus(bookingId, {
        status: 'returned',
        return_photo_paths: input.photos,
        return_notes: input.notes.trim(),
        return_confirmed_at: new Date().toISOString(),
      });
    }
    await delay(220);
    const booking = db.bookings.find((b) => b.id === bookingId && b.customerId === customerId);
    if (!booking) {
      throw new Error('Booking not found.');
    }
    if (!['accepted', 'handed_over'].includes(booking.status)) {
      throw new Error('Only active bookings can be marked as returned.');
    }
    if (input.photos.length === 0) {
      throw new Error('Please attach at least one return condition photo.');
    }
    const updated: Booking = {
      ...booking,
      status: 'returned',
      returnPhotos: input.photos,
      returnNotes: input.notes.trim(),
      returnConfirmedAt: new Date().toISOString(),
    };
    db = {
      ...db,
      bookings: db.bookings.map((b) => (b.id === bookingId ? updated : b)),
    };
    saveDb(db);
    return updated;
  },

  async acceptBooking(bookingId: string, ownerId: string): Promise<Booking> {
    if (isSupabaseConfigured) {
      return supabaseBookingService.updateStatus(bookingId, { status: 'accepted' });
    }
    await delay(160);
    const booking = db.bookings.find((b) => b.id === bookingId && b.ownerId === ownerId);
    if (!booking) throw new Error('Booking not found.');
    if (booking.status !== 'requested') throw new Error('Only pending requests can be accepted.');
    const updated: Booking = { ...booking, status: 'accepted' };
    db = { ...db, bookings: db.bookings.map((b) => (b.id === bookingId ? updated : b)) };
    saveDb(db);
    return updated;
  },

  async rejectBooking(bookingId: string, ownerId: string): Promise<Booking> {
    if (isSupabaseConfigured) {
      return supabaseBookingService.updateStatus(bookingId, {
        status: 'rejected',
        payment_status: 'demo_refunded',
      });
    }
    await delay(160);
    const booking = db.bookings.find((b) => b.id === bookingId && b.ownerId === ownerId);
    if (!booking) throw new Error('Booking not found.');
    if (booking.status !== 'requested') throw new Error('Only pending requests can be rejected.');
    const updated: Booking = { ...booking, status: 'rejected', paymentStatus: 'demo_refunded' };
    db = { ...db, bookings: db.bookings.map((b) => (b.id === bookingId ? updated : b)) };
    saveDb(db);
    return updated;
  },

  async confirmHandover(bookingId: string, ownerId: string): Promise<Booking> {
    if (isSupabaseConfigured) {
      return supabaseBookingService.updateStatus(bookingId, {
        status: 'handed_over',
        handover_confirmed_at: new Date().toISOString(),
      });
    }
    await delay(160);
    const booking = db.bookings.find((b) => b.id === bookingId && b.ownerId === ownerId);
    if (!booking) throw new Error('Booking not found.');
    if (booking.status !== 'accepted') throw new Error('Accept the booking before confirming handover.');
    const updated: Booking = {
      ...booking,
      status: 'handed_over',
      handoverConfirmedAt: new Date().toISOString(),
    };
    db = { ...db, bookings: db.bookings.map((b) => (b.id === bookingId ? updated : b)) };
    saveDb(db);
    return updated;
  },

  async confirmReturnComplete(bookingId: string, ownerId: string): Promise<Booking> {
    if (isSupabaseConfigured) {
      return supabaseBookingService.updateStatus(bookingId, {
        status: 'completed',
        return_confirmed_at: new Date().toISOString(),
      });
    }
    await delay(180);
    const booking = db.bookings.find((b) => b.id === bookingId && b.ownerId === ownerId);
    if (!booking) throw new Error('Booking not found.');
    if (!['handed_over', 'returned'].includes(booking.status)) {
      throw new Error('Only handed-over or returned bookings can be completed.');
    }
    const updated: Booking = {
      ...booking,
      status: 'completed',
      returnConfirmedAt: booking.returnConfirmedAt ?? new Date().toISOString(),
    };
    db = { ...db, bookings: db.bookings.map((b) => (b.id === bookingId ? updated : b)) };
    saveDb(db);
    return updated;
  },
};

export const disputeService = {
  async getByOwner(ownerName: string): Promise<DepositDispute[]> {
    await delay(100);
    return db.disputes
      .filter((d) => d.ownerName === ownerName)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async createReport(input: {
    bookingId: string;
    owner: User;
    reportType: 'damage' | 'late_return';
    claimedAmount: number;
    reason: string;
  }): Promise<{ complaint: Complaint; dispute?: DepositDispute }> {
    await delay(200);
    const booking = db.bookings.find((b) => b.id === input.bookingId && b.ownerId === input.owner.id);
    if (!booking) {
      throw new Error('Booking not found for this owner account.');
    }
    if (input.reason.trim().length < 10) {
      throw new Error('Please describe the issue in at least 10 characters.');
    }
    if (input.claimedAmount < 0 || input.claimedAmount > booking.pricing.deposit) {
      throw new Error(`Claimed amount must be between ₹0 and deposit (${formatINR(booking.pricing.deposit)}).`);
    }

    const today = new Date().toISOString().slice(0, 10);
    const complaint: Complaint = {
      id: `CMP-${Math.floor(110 + Math.random() * 880)}`,
      bookingId: booking.id,
      listingTitle: booking.listingTitle,
      raisedById: input.owner.id,
      raisedByName: input.owner.name,
      againstName: booking.customerName,
      category: input.reportType,
      description: input.reason.trim(),
      status: 'open',
      createdAt: today,
    };

    let dispute: DepositDispute | undefined;
    let nextDisputes = db.disputes;
    let nextBookings = db.bookings;

    if (input.claimedAmount > 0) {
      dispute = {
        id: `DSP-${Math.floor(310 + Math.random() * 680)}`,
        bookingId: booking.id,
        listingTitle: booking.listingTitle,
        customerName: booking.customerName,
        ownerName: input.owner.name,
        depositAmount: booking.pricing.deposit,
        claimedAmount: Math.round(input.claimedAmount),
        reason: input.reason.trim(),
        status: 'open',
        createdAt: today,
      };
      nextDisputes = [dispute, ...db.disputes];
      nextBookings = db.bookings.map((b) =>
        b.id === booking.id ? { ...b, status: 'disputed' } : b
      );
    }

    db = {
      ...db,
      complaints: [complaint, ...db.complaints],
      disputes: nextDisputes,
      bookings: nextBookings,
    };
    saveDb(db);
    return { complaint, dispute };
  },
};

export const complaintService = {
  async getByUser(userId: string): Promise<Complaint[]> {
    await delay(100);
    return db.complaints
      .filter((c) => c.raisedById === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async createComplaint(input: {
    bookingId: string;
    raisedBy: User;
    category: Complaint['category'];
    description: string;
  }): Promise<Complaint> {
    await delay(200);
    const booking = db.bookings.find((b) => b.id === input.bookingId);
    if (!booking) {
      throw new Error('Please select a valid booking.');
    }
    if (input.description.trim().length < 10) {
      throw new Error('Please describe the issue in at least 10 characters.');
    }
    const againstName =
      booking.customerId === input.raisedBy.id ? booking.ownerName : booking.customerName;

    const complaint: Complaint = {
      id: `CMP-${Math.floor(110 + Math.random() * 880)}`,
      bookingId: booking.id,
      listingTitle: booking.listingTitle,
      raisedById: input.raisedBy.id,
      raisedByName: input.raisedBy.name,
      againstName,
      category: input.category,
      description: input.description.trim(),
      status: 'open',
      createdAt: new Date().toISOString().slice(0, 10),
    };

    db = { ...db, complaints: [complaint, ...db.complaints] };
    saveDb(db);
    return complaint;
  },
};

export const communityService = {
  async getCommunities(): Promise<Community[]> {
    if (isSupabaseConfigured) {
      return supabaseCommunityService.getCommunities();
    }
    await delay(120);
    return [...db.communities];
  },

  async createCommunity(
    creator: User,
    input: {
      name: string;
      neighbourhood: string;
      city: string;
      description: string;
    }
  ): Promise<Community> {
    await delay(200);
    if (input.name.trim().length < 3) {
      throw new Error('Community name must be at least 3 characters.');
    }
    if (input.neighbourhood.trim().length < 2) {
      throw new Error('Please enter a neighbourhood or locality.');
    }
    const prefix = input.name
      .replace(/[^A-Za-z]/g, '')
      .slice(0, 3)
      .toUpperCase()
      .padEnd(3, 'X');
    const code = `${prefix}-${Math.floor(1000 + Math.random() * 8999)}`;
    const starterPlan = db.plans.find((p) => p.id === 'plan-starter') ?? db.plans[0];

    const community: Community = {
      id: `com-${Date.now()}`,
      name: input.name.trim(),
      neighbourhood: input.neighbourhood.trim(),
      city: input.city.trim() || 'Bengaluru',
      inviteCode: code,
      description:
        input.description.trim() || 'Private residential sharing circle for neighbours.',
      memberCount: 1,
      sharedItemCount: 0,
      planId: starterPlan.id,
      planName: starterPlan.name,
      adminId: creator.id,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    const managerMember: CommunityMember = {
      id: `mem-${Date.now()}`,
      communityId: community.id,
      userId: creator.id,
      name: creator.name,
      flatNumber: 'Manager',
      phone: creator.phone,
      role: 'manager',
      status: 'approved',
      joinedAt: community.createdAt,
    };

    db = {
      ...db,
      communities: [community, ...db.communities],
      communityMembers: [managerMember, ...db.communityMembers],
    };
    saveDb(db);
    return community;
  },

  async joinByInviteCode(
    user: User,
    inviteCode: string,
    flatNumber: string
  ): Promise<{ community: Community; member: CommunityMember }> {
    if (isSupabaseConfigured) {
      const res = await supabaseCommunityService.joinByInviteCode(inviteCode, flatNumber);
      const now = new Date().toISOString().slice(0, 10);
      return {
        community: {
          id: String(res.community_id),
          name: String(res.community_name),
          neighbourhood: String(res.neighbourhood ?? ''),
          city: String(res.city ?? 'Bengaluru'),
          inviteCode: inviteCode.trim().toUpperCase(),
          description: '',
          memberCount: 0,
          sharedItemCount: 0,
          planId: 'plan-starter',
          planName: 'Starter Circle',
          adminId: '',
          createdAt: now,
        },
        member: {
          id: String(res.member_id),
          communityId: String(res.community_id),
          userId: user.id,
          name: user.name,
          flatNumber: flatNumber.trim().toUpperCase(),
          phone: user.phone,
          role: 'resident',
          status: 'pending',
          joinedAt: now,
        },
      };
    }
    await delay(180);
    const normalized = inviteCode.trim().toUpperCase();
    const community = db.communities.find(
      (c) => c.inviteCode.toUpperCase() === normalized
    );
    if (!community) {
      throw new Error('No community found for that invite code. Check the code and try again.');
    }
    if (flatNumber.trim().length < 1) {
      throw new Error('Please enter your flat, villa, or house number.');
    }
    const existing = db.communityMembers.find(
      (m) => m.communityId === community.id && m.userId === user.id
    );
    if (existing) {
      throw new Error(
        existing.status === 'pending'
          ? `Your request for ${community.name} is already awaiting approval.`
          : `You are already a member of ${community.name}.`
      );
    }

    const member: CommunityMember = {
      id: `mem-${Date.now()}`,
      communityId: community.id,
      userId: user.id,
      name: user.name,
      flatNumber: flatNumber.trim().toUpperCase(),
      phone: user.phone,
      role: 'resident',
      status: 'pending',
      joinedAt: new Date().toISOString().slice(0, 10),
    };

    db = { ...db, communityMembers: [member, ...db.communityMembers] };
    saveDb(db);
    return { community, member };
  },

  async getMembers(communityId: string): Promise<CommunityMember[]> {
    await delay(100);
    return db.communityMembers
      .filter((m) => m.communityId === communityId)
      .sort((a, b) => (a.status === 'pending' ? -1 : 1) - (b.status === 'pending' ? -1 : 1));
  },

  async approveMember(memberId: string): Promise<CommunityMember> {
    await delay(140);
    const member = db.communityMembers.find((m) => m.id === memberId);
    if (!member) throw new Error('Resident request not found.');
    if (member.status === 'approved') return member;

    const updatedMember: CommunityMember = { ...member, status: 'approved' };
    db = {
      ...db,
      communityMembers: db.communityMembers.map((m) =>
        m.id === memberId ? updatedMember : m
      ),
      communities: db.communities.map((c) =>
        c.id === member.communityId ? { ...c, memberCount: c.memberCount + 1 } : c
      ),
    };
    saveDb(db);
    return updatedMember;
  },

  async rejectMember(memberId: string): Promise<void> {
    await delay(140);
    db = {
      ...db,
      communityMembers: db.communityMembers.filter((m) => m.id !== memberId),
    };
    saveDb(db);
  },

  async getAnnouncements(communityId: string): Promise<CommunityAnnouncement[]> {
    await delay(100);
    return db.announcements
      .filter((a) => a.communityId === communityId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async postAnnouncement(
    communityId: string,
    authorName: string,
    input: { title: string; body: string }
  ): Promise<CommunityAnnouncement> {
    await delay(160);
    if (input.title.trim().length < 3) {
      throw new Error('Announcement title must be at least 3 characters.');
    }
    if (input.body.trim().length < 8) {
      throw new Error('Please enter a short message for residents.');
    }
    const announcement: CommunityAnnouncement = {
      id: `ann-${Date.now()}`,
      communityId,
      authorName,
      title: input.title.trim(),
      body: input.body.trim(),
      createdAt: new Date().toISOString().slice(0, 10),
    };
    db = { ...db, announcements: [announcement, ...db.announcements] };
    saveDb(db);
    return announcement;
  },

  async getSharedItems(communityId: string): Promise<Listing[]> {
    await delay(120);
    return db.listings.filter(
      (item) => item.visibility === 'community_only' && item.communityId === communityId
    );
  },

  async addSharedItem(
    owner: User,
    community: Community,
    input: {
      title: string;
      category: Listing['category'];
      description: string;
      dailyPrice: number;
      deposit: number;
      visualKey: Listing['visualKey'];
    }
  ): Promise<Listing> {
    const created = await listingService.createListing(owner, {
      ...input,
      specs: ['Community-only item', `Pickup inside ${community.name}`],
      condition: 'Good',
      deliveryAvailable: false,
      deliveryFee: 0,
      visibility: 'community_only',
      communityId: community.id,
    });
    db = {
      ...db,
      communities: db.communities.map((c) =>
        c.id === community.id ? { ...c, sharedItemCount: c.sharedItemCount + 1 } : c
      ),
    };
    saveDb(db);
    return created;
  },

  async getCommunityBookings(communityId: string): Promise<Booking[]> {
    await delay(100);
    const communityListingIds = new Set(
      db.listings.filter((l) => l.communityId === communityId).map((l) => l.id)
    );
    return db.bookings
      .filter((b) => b.communityId === communityId || communityListingIds.has(b.listingId))
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
  },

  async getPlans(): Promise<SubscriptionPlan[]> {
    await delay(80);
    return [...db.plans];
  },

  async selectDemoPlan(communityId: string, planId: string): Promise<Community> {
    await delay(160);
    const plan = db.plans.find((p) => p.id === planId);
    if (!plan) throw new Error('Plan not found.');
    const community = db.communities.find((c) => c.id === communityId);
    if (!community) throw new Error('Community not found.');
    const updated: Community = {
      ...community,
      planId: plan.id,
      planName: plan.name,
    };
    db = {
      ...db,
      communities: db.communities.map((c) => (c.id === communityId ? updated : c)),
    };
    saveDb(db);
    return updated;
  },
};

export const adminService = {
  async getOverview(): Promise<{
    totalUsers: number;
    activeListings: number;
    pendingApprovals: number;
    totalBookings: number;
    openDisputes: number;
    openComplaints: number;
    commissionRate: number;
    grossRentVolume: number;
    platformRevenue: number;
    totalDepositsHeld: number;
  }> {
    await delay(120);
    const activeBookings = db.bookings.filter((b) => b.status !== 'cancelled' && b.status !== 'rejected');
    const heldBookings = db.bookings.filter((b) =>
      ['requested', 'accepted', 'handed_over', 'returned', 'disputed'].includes(b.status)
    );
    return {
      totalUsers: db.users.length,
      activeListings: db.listings.filter((l) => l.status === 'active').length,
      pendingApprovals: db.listings.filter((l) => l.status === 'pending_approval').length,
      totalBookings: db.bookings.length,
      openDisputes: db.disputes.filter((d) => d.status === 'open').length,
      openComplaints: db.complaints.filter((c) => c.status !== 'resolved').length,
      commissionRate: db.commission.defaultRate,
      grossRentVolume: activeBookings.reduce((sum, b) => sum + b.pricing.rentSubtotal, 0),
      platformRevenue: activeBookings.reduce((sum, b) => sum + b.pricing.commissionAmount, 0),
      totalDepositsHeld: heldBookings.reduce((sum, b) => sum + b.pricing.deposit, 0),
    };
  },

  async getChartData(): Promise<{
    categoryCounts: { label: string; count: number }[];
    statusCounts: { label: string; count: number }[];
    revenueByListing: { label: string; rent: number; commission: number; payout: number }[];
  }> {
    await delay(100);
    const catMap = new Map<string, number>();
    for (const item of db.listings) {
      const catLabel = CATEGORIES.find((c) => c.id === item.category)?.name ?? item.category;
      catMap.set(catLabel, (catMap.get(catLabel) ?? 0) + 1);
    }

    const statusMap = new Map<string, number>();
    for (const b of db.bookings) {
      const label = b.status.replace('_', ' ');
      statusMap.set(label, (statusMap.get(label) ?? 0) + 1);
    }

    const revMap = new Map<string, { rent: number; commission: number; payout: number }>();
    for (const b of db.bookings) {
      if (b.status === 'cancelled' || b.status === 'rejected') continue;
      const key = b.listingTitle.length > 22 ? `${b.listingTitle.slice(0, 22)}…` : b.listingTitle;
      const prev = revMap.get(key) ?? { rent: 0, commission: 0, payout: 0 };
      revMap.set(key, {
        rent: prev.rent + b.pricing.rentSubtotal,
        commission: prev.commission + b.pricing.commissionAmount,
        payout: prev.payout + b.pricing.ownerPayout,
      });
    }

    return {
      categoryCounts: Array.from(catMap.entries()).map(([label, count]) => ({ label, count })),
      statusCounts: Array.from(statusMap.entries()).map(([label, count]) => ({ label, count })),
      revenueByListing: Array.from(revMap.entries())
        .map(([label, v]) => ({ label, ...v }))
        .sort((a, b) => b.rent - a.rent)
        .slice(0, 5),
    };
  },

  async getUsers(): Promise<User[]> {
    await delay(100);
    return [...db.users];
  },

  async toggleUserVerified(userId: string): Promise<User> {
    await delay(120);
    const existing = db.users.find((u) => u.id === userId);
    if (!existing) throw new Error('User not found.');
    const updated: User = { ...existing, verified: !existing.verified };
    db = { ...db, users: db.users.map((u) => (u.id === userId ? updated : u)) };
    saveDb(db);
    return updated;
  },

  async toggleUserSuspended(userId: string): Promise<User> {
    await delay(120);
    const existing = db.users.find((u) => u.id === userId);
    if (!existing) throw new Error('User not found.');
    if (existing.role === 'admin') {
      throw new Error('Admin accounts cannot be suspended from the portal.');
    }
    const updated: User = { ...existing, suspended: !existing.suspended };
    db = { ...db, users: db.users.map((u) => (u.id === userId ? updated : u)) };
    saveDb(db);
    return updated;
  },

  async setListingStatus(listingId: string, status: Listing['status']): Promise<Listing> {
    await delay(140);
    const existing = db.listings.find((l) => l.id === listingId);
    if (!existing) throw new Error('Listing not found.');
    const updated: Listing = { ...existing, status };
    db = { ...db, listings: db.listings.map((l) => (l.id === listingId ? updated : l)) };
    saveDb(db);
    return updated;
  },

  async getComplaints(): Promise<Complaint[]> {
    await delay(100);
    return [...db.complaints].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async updateComplaintStatus(
    complaintId: string,
    status: Complaint['status']
  ): Promise<Complaint> {
    await delay(140);
    const existing = db.complaints.find((c) => c.id === complaintId);
    if (!existing) throw new Error('Complaint not found.');
    const updated: Complaint = { ...existing, status };
    db = { ...db, complaints: db.complaints.map((c) => (c.id === complaintId ? updated : c)) };
    saveDb(db);
    return updated;
  },

  async getDisputes(): Promise<DepositDispute[]> {
    await delay(100);
    return [...db.disputes].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async resolveDispute(
    disputeId: string,
    resolution: Exclude<DepositDispute['status'], 'open'>
  ): Promise<DepositDispute> {
    await delay(180);
    const existing = db.disputes.find((d) => d.id === disputeId);
    if (!existing) throw new Error('Dispute not found.');
    const updated: DepositDispute = { ...existing, status: resolution };
    db = {
      ...db,
      disputes: db.disputes.map((d) => (d.id === disputeId ? updated : d)),
      bookings: db.bookings.map((b) =>
        b.id === existing.bookingId ? { ...b, status: 'completed' } : b
      ),
    };
    saveDb(db);
    return updated;
  },

  async getCommissionConfig(): Promise<CommissionConfig> {
    if (isSupabaseConfigured) {
      return supabaseAdminService.getCommissionConfig();
    }
    await delay(80);
    return { ...db.commission };
  },

  async updateCommissionRate(
    ratePercent: number,
    adminName: string,
    note: string
  ): Promise<CommissionConfig> {
    if (isSupabaseConfigured) {
      if (Number.isNaN(ratePercent) || ratePercent < 0 || ratePercent > 40) {
        throw new Error('Commission rate must be between 0% and 40%.');
      }
      return supabaseAdminService.updateCommissionRate(ratePercent, adminName, note);
    }
    await delay(160);
    if (Number.isNaN(ratePercent) || ratePercent < 0 || ratePercent > 40) {
      throw new Error('Commission rate must be between 0% and 40%.');
    }
    const nextConfig: CommissionConfig = {
      defaultRate: Number((ratePercent / 100).toFixed(4)),
      updatedAt: new Date().toISOString().slice(0, 10),
      updatedBy: adminName,
      note:
        note.trim() ||
        'Applied to rent only for new bookings. Existing bookings retain their locked rate.',
    };
    db = { ...db, commission: nextConfig };
    saveDb(db);
    return nextConfig;
  },

  async updateSubscriptionPlan(
    planId: string,
    updates: Partial<
      Pick<SubscriptionPlan, 'name' | 'monthlyPrice' | 'memberLimit' | 'sharedItemLimit' | 'active'>
    >
  ): Promise<SubscriptionPlan> {
    await delay(160);
    const existing = db.plans.find((p) => p.id === planId);
    if (!existing) throw new Error('Plan not found.');
    if (updates.monthlyPrice !== undefined && updates.monthlyPrice < 0) {
      throw new Error('Plan price cannot be negative.');
    }
    const updated: SubscriptionPlan = { ...existing, ...updates };
    db = {
      ...db,
      plans: db.plans.map((p) => (p.id === planId ? updated : p)),
    };
    saveDb(db);
    return updated;
  },
};

export const notificationService = {
  async getForUser(userId: string): Promise<AppNotification[]> {
    if (isSupabaseConfigured) {
      return supabaseNotificationService.getForUser(userId);
    }
    await delay(80);
    return db.notifications.filter((n) => n.userId === userId);
  },

  async markRead(notificationId: string): Promise<AppNotification | null> {
    if (isSupabaseConfigured) {
      await supabaseNotificationService.markRead(notificationId);
      return null;
    }
    await delay(60);
    const existing = db.notifications.find((n) => n.id === notificationId);
    if (!existing) return null;
    const updated: AppNotification = { ...existing, read: true };
    db = {
      ...db,
      notifications: db.notifications.map((n) => (n.id === notificationId ? updated : n)),
    };
    saveDb(db);
    return updated;
  },

  async markAllRead(userId: string): Promise<void> {
    if (isSupabaseConfigured) {
      const list = await supabaseNotificationService.getForUser(userId);
      await Promise.all(list.filter((n) => !n.read).map((n) => supabaseNotificationService.markRead(n.id)));
      return;
    }
    await delay(60);
    db = {
      ...db,
      notifications: db.notifications.map((n) => (n.userId === userId ? { ...n, read: true } : n)),
    };
    saveDb(db);
  },
};
