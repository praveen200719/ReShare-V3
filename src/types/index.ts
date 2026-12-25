export type UserRole = 'customer' | 'owner' | 'community' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  neighbourhood: string;
  city: string;
  verified: boolean;
  rating: number;
  reviewCount: number;
  joinedAt: string;
  avatarInitials: string;
  communityIds: string[];
  suspended?: boolean;
}

export type CategoryId =
  | 'power-tools'
  | 'projectors'
  | 'cameras'
  | 'cleaning'
  | 'garden'
  | 'kitchen'
  | 'travel'
  | 'events';

export interface Category {
  id: CategoryId;
  name: string;
  shortDescription: string;
  typicalDailyPrice: number;
  itemCount: number;
}

export type ListingStatus = 'active' | 'paused' | 'pending_approval' | 'blocked';
export type ListingVisibility = 'public' | 'community_only';
export type VisualKey = 'drill' | 'projector' | 'camera' | 'washer' | 'ladder' | 'vacuum' | 'tent' | 'speaker' | 'mixer' | 'trimmer' | 'gimbal' | 'steam';

export interface Listing {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerRating: number;
  ownerReviews: number;
  title: string;
  category: CategoryId;
  description: string;
  specs: string[];
  condition: 'Like new' | 'Good' | 'Well used';
  dailyPrice: number;
  deposit: number;
  deliveryAvailable: boolean;
  deliveryFee: number;
  distanceKm: number;
  neighbourhood: string;
  imageUrl?: string;
  visualKey: VisualKey;
  status: ListingStatus;
  visibility: ListingVisibility;
  communityId?: string;
  blockedDates: string[];
  rating: number;
  reviewCount: number;
  createdAt: string;
}

export type BookingStatus =
  | 'requested'
  | 'accepted'
  | 'rejected'
  | 'handed_over'
  | 'returned'
  | 'completed'
  | 'cancelled'
  | 'disputed';

export type DeliveryMethod = 'pickup' | 'delivery';

export interface PriceBreakdown {
  days: number;
  dailyPrice: number;
  rentSubtotal: number;
  deliveryFee: number;
  deposit: number;
  commissionRate: number;
  commissionAmount: number;
  ownerPayout: number;
  totalPayable: number;
}

export interface Booking {
  id: string;
  listingId: string;
  listingTitle: string;
  customerId: string;
  customerName: string;
  ownerId: string;
  ownerName: string;
  communityId?: string;
  startDate: string;
  endDate: string;
  deliveryMethod: DeliveryMethod;
  status: BookingStatus;
  pricing: PriceBreakdown;
  paymentStatus: 'demo_paid' | 'demo_refunded' | 'pending';
  paymentReference?: string;
  returnPhotos?: string[];
  returnNotes?: string;
  handoverConfirmedAt?: string;
  returnConfirmedAt?: string;
  createdAt: string;
}

export interface Review {
  id: string;
  bookingId: string;
  listingId: string;
  authorId: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export type ComplaintStatus = 'open' | 'in_review' | 'resolved';

export interface Complaint {
  id: string;
  bookingId: string;
  listingTitle: string;
  raisedById: string;
  raisedByName: string;
  againstName: string;
  category: 'damage' | 'late_return' | 'item_mismatch' | 'behaviour' | 'other';
  description: string;
  status: ComplaintStatus;
  createdAt: string;
}

export interface DepositDispute {
  id: string;
  bookingId: string;
  listingTitle: string;
  customerName: string;
  ownerName: string;
  depositAmount: number;
  claimedAmount: number;
  reason: string;
  status: 'open' | 'resolved_refund_customer' | 'resolved_pay_owner' | 'resolved_split';
  createdAt: string;
}

export interface Community {
  id: string;
  name: string;
  neighbourhood: string;
  city: string;
  inviteCode: string;
  description: string;
  memberCount: number;
  sharedItemCount: number;
  planId: string;
  planName: string;
  adminId: string;
  createdAt: string;
}

export interface CommunityMember {
  id: string;
  communityId: string;
  userId: string;
  name: string;
  flatNumber: string;
  phone: string;
  role: 'manager' | 'resident';
  status: 'approved' | 'pending';
  joinedAt: string;
}

export interface CommunityAnnouncement {
  id: string;
  communityId: string;
  authorName: string;
  title: string;
  body: string;
  createdAt: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  targetAudience: string;
  monthlyPrice: number;
  memberLimit: number;
  sharedItemLimit: number;
  features: string[];
  active: boolean;
}

export interface CommissionConfig {
  defaultRate: number;
  updatedAt: string;
  updatedBy: string;
  note: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface ListingFilters {
  query?: string;
  category?: CategoryId | 'all';
  maxPrice?: number;
  maxDistanceKm?: number;
  availableOnly?: boolean;
  visibility?: ListingVisibility;
  communityId?: string;
}

export interface AuthSession {
  user: User;
  isDemoMode: boolean;
}
