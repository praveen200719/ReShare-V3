import { supabase } from '../lib/supabase';
import type {
  AppNotification,
  Booking,
  Category,
  CategoryId,
  CommissionConfig,
  Community,
  DeliveryMethod,
  Listing,
  ListingFilters,
  User,
  UserRole,
  VisualKey,
} from '../types';

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in Secrets.');
  }
  return supabase;
}

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'RS'
  );
}

function isSafeMediaUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/webp;base64,')
  ) {
    return trimmed;
  }
  return undefined;
}

function sanitizeFileName(name: string): string {
  const cleaned = name.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
  return cleaned.slice(0, 80) || 'image.jpg';
}

function mapProfileRow(row: Record<string, unknown>, communityIds: string[] = []): User {
  const name = String(row.name ?? 'ReShare User');
  const rawRole = String(row.role ?? 'customer');
  const role: UserRole =
    rawRole === 'owner' || rawRole === 'community' || rawRole === 'admin' ? rawRole : 'customer';

  return {
    id: String(row.id),
    name,
    email: String(row.email ?? ''),
    phone: String(row.phone ?? ''),
    role,
    neighbourhood: String(row.neighbourhood ?? 'Indiranagar'),
    city: String(row.city ?? 'Bengaluru'),
    verified: Boolean(row.verified),
    rating: Number(row.rating ?? 0),
    reviewCount: Number(row.review_count ?? 0),
    joinedAt: String(row.created_at ?? '').slice(0, 10) || new Date().toISOString().slice(0, 10),
    avatarInitials: String(row.avatar_initials ?? getInitials(name)),
    communityIds,
    suspended: Boolean(row.suspended),
  };
}

function mapListingRow(row: Record<string, unknown>): Listing {
  const owner = (row.owner ?? {}) as Record<string, unknown>;
  const imagePaths = Array.isArray(row.image_paths) ? (row.image_paths as string[]) : [];
  const firstImage = imagePaths[0] ? resolveListingImageUrl(imagePaths[0]) : undefined;

  return {
    id: String(row.id),
    ownerId: String(row.owner_id),
    ownerName: String(owner.name ?? 'Neighbour'),
    ownerRating: Number(owner.rating ?? 0),
    ownerReviews: Number(owner.review_count ?? 0),
    title: String(row.title ?? ''),
    category: (String(row.category_id ?? 'power-tools') as CategoryId),
    description: String(row.description ?? ''),
    specs: Array.isArray(row.specs) ? row.specs.map(String) : [],
    condition:
      row.condition === 'Like new' || row.condition === 'Well used' ? row.condition : 'Good',
    dailyPrice: Number(row.daily_price ?? 0),
    deposit: Number(row.deposit ?? 0),
    deliveryAvailable: Boolean(row.delivery_available),
    deliveryFee: Number(row.delivery_fee ?? 0),
    distanceKm: Number(row.distance_km ?? 0.5),
    neighbourhood: String(row.neighbourhood ?? 'Indiranagar'),
    imageUrl: isSafeMediaUrl(firstImage),
    visualKey: (String(row.visual_key ?? 'drill') as VisualKey),
    status: (String(row.status ?? 'pending_approval') as Listing['status']),
    visibility: row.visibility === 'community_only' ? 'community_only' : 'public',
    communityId: row.community_id ? String(row.community_id) : undefined,
    blockedDates: Array.isArray(row.blocked_dates) ? row.blocked_dates.map(String) : [],
    rating: Number(row.rating ?? 0),
    reviewCount: Number(row.review_count ?? 0),
    createdAt: String(row.created_at ?? '').slice(0, 10),
  };
}

function resolveListingImageUrl(pathOrUrl: string): string {
  if (pathOrUrl.startsWith('https://') || pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('/')) {
    return pathOrUrl;
  }
  const client = requireClient();
  const { data } = client.storage.from('listing-images').getPublicUrl(pathOrUrl);
  return data.publicUrl;
}

function mapBookingRow(row: Record<string, unknown>): Booking {
  const listing = (row.listing ?? {}) as Record<string, unknown>;
  const customer = (row.customer ?? {}) as Record<string, unknown>;
  const owner = (row.owner ?? {}) as Record<string, unknown>;
  const rawPay = String(row.payment_status ?? 'demo_paid');
  const paymentStatus: Booking['paymentStatus'] =
    rawPay === 'demo_refunded' || rawPay === 'refunded'
      ? 'demo_refunded'
      : rawPay === 'pending'
        ? 'pending'
        : 'demo_paid';

  return {
    id: String(row.id),
    listingId: String(row.listing_id),
    listingTitle: String(listing.title ?? row.booking_code ?? 'Rental item'),
    customerId: String(row.customer_id),
    customerName: String(customer.name ?? 'Borrower'),
    ownerId: String(row.owner_id),
    ownerName: String(owner.name ?? 'Owner'),
    communityId: row.community_id ? String(row.community_id) : undefined,
    startDate: String(row.start_date),
    endDate: String(row.end_date),
    deliveryMethod: row.delivery_method === 'delivery' ? 'delivery' : 'pickup',
    status: String(row.status ?? 'requested') as Booking['status'],
    pricing: {
      days: Number(row.days ?? 1),
      dailyPrice: Number(row.daily_price ?? 0),
      rentSubtotal: Number(row.rent_subtotal ?? 0),
      deliveryFee: Number(row.delivery_fee ?? 0),
      deposit: Number(row.deposit ?? 0),
      commissionRate: Number(row.commission_rate ?? 0.15),
      commissionAmount: Number(row.commission_amount ?? 0),
      ownerPayout: Number(row.owner_payout ?? 0),
      totalPayable: Number(row.total_payable ?? 0),
    },
    paymentStatus,
    paymentReference: row.payment_reference ? String(row.payment_reference) : undefined,
    returnPhotos: Array.isArray(row.return_photo_paths) ? row.return_photo_paths.map(String) : undefined,
    returnNotes: row.return_notes ? String(row.return_notes) : undefined,
    handoverConfirmedAt: row.handover_confirmed_at ? String(row.handover_confirmed_at) : undefined,
    returnConfirmedAt: row.return_confirmed_at ? String(row.return_confirmed_at) : undefined,
    createdAt: String(row.created_at ?? '').slice(0, 10),
  };
}

export const supabaseAuthService = {
  async fetchProfile(userId: string): Promise<User> {
    const client = requireClient();
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    if (error || !data) {
      throw new Error(
        error?.message ||
          'Profile not found. Make sure migrations 001–005 have been executed in Supabase SQL Editor.'
      );
    }

    const { data: memberships } = await client
      .from('community_members')
      .select('community_id')
      .eq('user_id', userId)
      .eq('status', 'approved');

    const communityIds = Array.isArray(memberships)
      ? memberships.map((m) => String((m as Record<string, unknown>).community_id))
      : [];

    return mapProfileRow(data as Record<string, unknown>, communityIds);
  },

  async login(email: string, password: string): Promise<User> {
    const client = requireClient();
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error || !data.user) {
      throw new Error(error?.message || 'Unable to sign in with those credentials.');
    }
    return this.fetchProfile(data.user.id);
  },

  async signup(input: {
    name: string;
    email: string;
    phone: string;
    neighbourhood: string;
    password: string;
    role: Exclude<UserRole, 'admin'>;
  }): Promise<{ user: User | null; needsEmailConfirmation: boolean }> {
    const client = requireClient();
    // Client never sends 'admin' — database trigger enforces this server-side too
    const safeRole: Exclude<UserRole, 'admin'> =
      input.role === 'owner' || input.role === 'community' ? input.role : 'customer';

    const { data, error } = await client.auth.signUp({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      options: {
        data: {
          name: input.name.trim(),
          phone: input.phone.trim(),
          neighbourhood: input.neighbourhood.trim() || 'Indiranagar',
          city: 'Bengaluru',
          role: safeRole,
        },
      },
    });
    if (error) {
      throw new Error(error.message);
    }
    if (!data.session || !data.user) {
      return { user: null, needsEmailConfirmation: true };
    }
    const profile = await this.fetchProfile(data.user.id);
    return { user: profile, needsEmailConfirmation: false };
  },

  async logout(): Promise<void> {
    const client = requireClient();
    await client.auth.signOut();
  },

  async updateProfile(
    userId: string,
    updates: Pick<User, 'name' | 'phone' | 'neighbourhood' | 'city'>
  ): Promise<User> {
    const client = requireClient();
    const trimmedName = updates.name.trim();
    const { data, error } = await client
      .from('profiles')
      .update({
        name: trimmedName,
        phone: updates.phone.trim(),
        neighbourhood: updates.neighbourhood.trim(),
        city: updates.city.trim() || 'Bengaluru',
        avatar_initials: getInitials(trimmedName),
      })
      .eq('id', userId)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'Unable to update profile.');
    }
    return mapProfileRow(data as Record<string, unknown>);
  },
};

export const supabaseStorageService = {
  async uploadListingImage(userId: string, file: File): Promise<string> {
    const client = requireClient();
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      throw new Error('Only JPG, PNG, or WebP images are allowed.');
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('Image must be 5 MB or smaller.');
    }
    const storagePath = `${userId}/${Date.now()}-${sanitizeFileName(file.name)}`;
    const { error } = await client.storage.from('listing-images').upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });
    if (error) throw new Error(error.message);
    return storagePath;
  },

  async uploadReturnPhoto(bookingId: string, file: File): Promise<string> {
    const client = requireClient();
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      throw new Error('Only JPG, PNG, or WebP images are allowed.');
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('Return photo must be 5 MB or smaller.');
    }
    const storagePath = `${bookingId}/${Date.now()}-${sanitizeFileName(file.name)}`;
    const { error } = await client.storage.from('return-photos').upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });
    if (error) throw new Error(error.message);
    return storagePath;
  },
};

export const supabaseListingService = {
  async getCategories(): Promise<Category[]> {
    const client = requireClient();
    const { data, error } = await client.from('categories').select('*').order('name');
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: String(row.id) as CategoryId,
      name: String(row.name),
      shortDescription: String(row.short_description ?? ''),
      typicalDailyPrice: Number(row.typical_daily_price ?? 0),
      itemCount: 0,
    }));
  },

  async getListings(filters: ListingFilters = {}): Promise<Listing[]> {
    const client = requireClient();
    let query = client
      .from('listings')
      .select('*, owner:profiles!listings_owner_id_fkey(name, rating, review_count)')
      .order('created_at', { ascending: false });

    if (filters.communityId) {
      query = query.eq('community_id', filters.communityId);
    } else {
      query = query.eq('visibility', filters.visibility ?? 'public');
    }
    if (filters.category && filters.category !== 'all') {
      query = query.eq('category_id', filters.category);
    }
    if (filters.maxPrice !== undefined) {
      query = query.lte('daily_price', filters.maxPrice);
    }
    if (filters.maxDistanceKm !== undefined) {
      query = query.lte('distance_km', filters.maxDistanceKm);
    }
    if (filters.availableOnly) {
      query = query.eq('status', 'active');
    }
    if (filters.query?.trim()) {
      const q = filters.query.trim().replace(/[%,()]/g, '');
      query = query.or(`title.ilike.%${q}%,description.ilike.%${q}%,neighbourhood.ilike.%${q}%`);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => mapListingRow(row as Record<string, unknown>));
  },

  async getListingById(id: string): Promise<Listing | null> {
    const client = requireClient();
    const { data, error } = await client
      .from('listings')
      .select('*, owner:profiles!listings_owner_id_fkey(name, rating, review_count)')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapListingRow(data as Record<string, unknown>) : null;
  },

  async getOwnerListings(ownerId: string): Promise<Listing[]> {
    const client = requireClient();
    const { data, error } = await client
      .from('listings')
      .select('*, owner:profiles!listings_owner_id_fkey(name, rating, review_count)')
      .eq('owner_id', ownerId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => mapListingRow(row as Record<string, unknown>));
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
    const client = requireClient();
    const imagePaths = input.imageUrl ? [input.imageUrl] : [];
    const { data, error } = await client
      .from('listings')
      .insert({
        owner_id: owner.id,
        title: input.title.trim(),
        category_id: input.category,
        description: input.description.trim(),
        specs: input.specs.filter((s) => s.trim().length > 0),
        condition: input.condition,
        daily_price: Math.round(input.dailyPrice),
        deposit: Math.round(input.deposit),
        delivery_available: input.deliveryAvailable,
        delivery_fee: input.deliveryAvailable ? Math.max(0, Math.round(input.deliveryFee)) : 0,
        neighbourhood: owner.neighbourhood || 'Indiranagar',
        image_paths: imagePaths,
        visual_key: input.visualKey,
        status: 'pending_approval',
        visibility: input.visibility,
        community_id: input.visibility === 'community_only' ? input.communityId ?? null : null,
      })
      .select('*, owner:profiles!listings_owner_id_fkey(name, rating, review_count)')
      .single();

    if (error || !data) throw new Error(error?.message || 'Unable to create listing.');
    return mapListingRow(data as Record<string, unknown>);
  },
};

export const supabaseBookingService = {
  async getUnavailableDates(listingId: string): Promise<string[]> {
    const client = requireClient();
    const { data, error } = await client.rpc('get_listing_unavailable_dates', {
      p_listing_id: listingId,
    });
    if (error) throw new Error(error.message);
    return Array.isArray(data) ? data.map(String) : [];
  },

  async createBooking(input: {
    listingId: string;
    startDate: string;
    endDate: string;
    deliveryMethod: DeliveryMethod;
    paymentMethodLabel: string;
  }): Promise<Booking> {
    const client = requireClient();
    const { data, error } = await client.rpc('create_booking_with_pricing', {
      p_listing_id: input.listingId,
      p_start_date: input.startDate,
      p_end_date: input.endDate,
      p_delivery_method: input.deliveryMethod,
      p_payment_method: input.paymentMethodLabel,
    });
    if (error || !data) {
      throw new Error(error?.message || 'Unable to create booking.');
    }
    return mapBookingRow(data as Record<string, unknown>);
  },

  async getByCustomer(customerId: string): Promise<Booking[]> {
    const client = requireClient();
    const { data, error } = await client
      .from('bookings')
      .select(
        '*, listing:listings(title), customer:profiles!bookings_customer_id_fkey(name), owner:profiles!bookings_owner_id_fkey(name)'
      )
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => mapBookingRow(row as Record<string, unknown>));
  },

  async getByOwner(ownerId: string): Promise<Booking[]> {
    const client = requireClient();
    const { data, error } = await client
      .from('bookings')
      .select(
        '*, listing:listings(title), customer:profiles!bookings_customer_id_fkey(name), owner:profiles!bookings_owner_id_fkey(name)'
      )
      .eq('owner_id', ownerId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => mapBookingRow(row as Record<string, unknown>));
  },

  async updateStatus(
    bookingId: string,
    patch: Record<string, unknown>
  ): Promise<Booking> {
    const client = requireClient();
    const { data, error } = await client
      .from('bookings')
      .update(patch)
      .eq('id', bookingId)
      .select(
        '*, listing:listings(title), customer:profiles!bookings_customer_id_fkey(name), owner:profiles!bookings_owner_id_fkey(name)'
      )
      .single();
    if (error || !data) throw new Error(error?.message || 'Unable to update booking.');
    return mapBookingRow(data as Record<string, unknown>);
  },
};

export const supabaseCommunityService = {
  async getCommunities(): Promise<Community[]> {
    const client = requireClient();
    const { data, error } = await client
      .from('communities')
      .select('*, plan:subscription_plans(name)')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => {
      const plan = (row.plan ?? {}) as Record<string, unknown>;
      return {
        id: String(row.id),
        name: String(row.name),
        neighbourhood: String(row.neighbourhood),
        city: String(row.city ?? 'Bengaluru'),
        inviteCode: String(row.invite_code),
        description: String(row.description ?? ''),
        memberCount: 0,
        sharedItemCount: 0,
        planId: String(row.plan_id ?? 'plan-starter'),
        planName: String(plan.name ?? 'Starter Circle'),
        adminId: String(row.admin_id),
        createdAt: String(row.created_at ?? '').slice(0, 10),
      };
    });
  },

  async joinByInviteCode(inviteCode: string, flatNumber: string) {
    const client = requireClient();
    const { data, error } = await client.rpc('join_community_by_invite_code', {
      p_invite_code: inviteCode,
      p_flat_number: flatNumber,
    });
    if (error) throw new Error(error.message);
    return data as Record<string, unknown>;
  },
};

export const supabaseAdminService = {
  async getCommissionConfig(): Promise<CommissionConfig> {
    const client = requireClient();
    const { data, error } = await client
      .from('commission_config')
      .select('*')
      .eq('id', 1)
      .single();
    if (error || !data) throw new Error(error?.message || 'Unable to load commission config.');
    return {
      defaultRate: Number(data.default_rate),
      updatedAt: String(data.updated_at ?? '').slice(0, 10),
      updatedBy: String(data.updated_by ?? 'admin'),
      note: String(data.note ?? ''),
    };
  },

  async updateCommissionRate(
    ratePercent: number,
    adminName: string,
    note: string
  ): Promise<CommissionConfig> {
    const client = requireClient();
    const { data, error } = await client
      .from('commission_config')
      .update({
        default_rate: Number((ratePercent / 100).toFixed(4)),
        updated_by: adminName,
        note: note.trim() || 'Applied to rent only for new bookings.',
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1)
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message || 'Only admins can update commission rate.');
    return {
      defaultRate: Number(data.default_rate),
      updatedAt: String(data.updated_at ?? '').slice(0, 10),
      updatedBy: String(data.updated_by ?? adminName),
      note: String(data.note ?? ''),
    };
  },
};

export const supabaseNotificationService = {
  async getForUser(userId: string): Promise<AppNotification[]> {
    const client = requireClient();
    const { data, error } = await client
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      title: String(row.title),
      message: String(row.message),
      read: Boolean(row.read),
      createdAt: String(row.created_at ?? '').slice(0, 10),
    }));
  },

  async markRead(notificationId: string): Promise<void> {
    const client = requireClient();
    const { error } = await client
      .from('notifications')
      .update({ read: true })
      .eq('id', notificationId);
    if (error) throw new Error(error.message);
  },
};
