import { supabase } from '@/lib/supabase/client';
import type { ServiceProvider, ServiceBooking } from '@/lib/types';
import type { DbServiceProvider, DbServiceBooking, ServiceBookingStatus } from '@/lib/supabase/types';
import type { MobileUserProfile } from '@/lib/auth/AuthContext';

function mapDbServiceProvider(row: DbServiceProvider): ServiceProvider {
  return {
    id: row.id,
    societyId: row.society_id,
    userId: row.user_id,
    name: row.name,
    category: row.category,
    phone: row.phone,
    avatarUrl: row.avatar_url ?? null,
    rating: Number(row.rating) || 5.0,
    reviewCount: row.review_count || 0,
    experience: row.experience ?? '',
    startingPrice: row.starting_price || 300,
    verified: row.verified,
    available: row.available,
    bio: row.bio ?? '',
    address: row.address ?? null,
    latitude: row.latitude != null ? Number(row.latitude) : null,
    longitude: row.longitude != null ? Number(row.longitude) : null,
  };
}

interface BookingRowWithRelations extends DbServiceBooking {
  service_providers?: { name: string } | null;
  profiles?: { full_name: string | null } | null;
}

function mapDbServiceBooking(row: BookingRowWithRelations): ServiceBooking {
  return {
    id: row.id,
    providerId: row.provider_id,
    providerName: row.service_providers?.name ?? 'Assigned Provider',
    residentId: row.resident_id,
    residentName: row.profiles?.full_name ?? 'Resident',
    service: row.service_title,
    serviceTitle: row.service_title,
    notes: row.description,
    scheduledAt: row.scheduled_at,
    status: row.status as ServiceBookingStatus,
    amount: row.amount,
    flat: row.flat_number ? (row.block ? `${row.block}-${row.flat_number}` : row.flat_number) : 'N/A',
    block: row.block,
    createdAt: row.created_at,
  };
}

// ─── Resolve Provider ID from user ID if needed ──────────────────────────────

export async function resolveProviderId(providerId?: string | null, userId?: string | null): Promise<string | null> {
  if (providerId) return providerId;
  if (!userId) return null;
  const { data } = await supabase
    .from('service_providers')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();
  return data?.id ?? null;
}

// ─── 1. Get Providers ─────────────────────────────────────────────────────────

export async function fetchServiceProviders(societyId?: string | null, category?: string): Promise<{ data?: ServiceProvider[]; error?: string }> {
  try {
    let query = supabase.from('service_providers').select('*').order('name');
    if (societyId) {
      query = query.eq('society_id', societyId);
    }
    if (category && category !== 'All') {
      query = query.eq('category', category);
    }
    const { data, error } = await query;
    if (error) return { error: error.message };
    return { data: (data as DbServiceProvider[]).map(mapDbServiceProvider) };
  } catch (err: any) {
    return { error: err.message || 'Failed to fetch service providers.' };
  }
}

// ─── 2. Create Service Booking (Resident) ─────────────────────────────────────

export async function createServiceBooking(
  input: {
    providerId: string;
    serviceTitle: string;
    scheduledAt: string;
    amount: number;
    description?: string;
  },
  profile: MobileUserProfile
): Promise<{ success?: boolean; data?: ServiceBooking; error?: string }> {
  try {
    if (!profile.societyId) {
      return { error: 'Active society membership required to book services.' };
    }
    if (!input.providerId || !input.serviceTitle?.trim()) {
      return { error: 'Provider and service description are required.' };
    }
    if (!input.scheduledAt) {
      return { error: 'Scheduled date and time are required.' };
    }

    const schedTime = new Date(input.scheduledAt).getTime();
    if (isNaN(schedTime)) {
      return { error: 'Invalid scheduled date and time.' };
    }

    const insertData = {
      society_id: profile.societyId,
      provider_id: input.providerId,
      resident_id: profile.id,
      service_title: input.serviceTitle.trim(),
      description: input.description?.trim() || null,
      flat_number: profile.flatNumber || 'N/A',
      block: profile.block || null,
      scheduled_at: new Date(input.scheduledAt).toISOString(),
      status: 'pending' as ServiceBookingStatus,
      amount: input.amount > 0 ? input.amount : 300,
    };

    const { data, error } = await supabase
      .from('service_bookings')
      .insert(insertData)
      .select('*, service_providers(name), profiles(full_name)')
      .single();

    if (error) {
      return { error: error.message };
    }

    return { success: true, data: mapDbServiceBooking(data) };
  } catch (err: any) {
    return { error: err.message || 'Failed to create booking.' };
  }
}

// ─── 3. Get Resident Bookings ────────────────────────────────────────────────

export async function fetchResidentServiceBookings(residentId: string): Promise<{ data?: ServiceBooking[]; error?: string }> {
  try {
    const { data, error } = await supabase
      .from('service_bookings')
      .select('*, service_providers(name, category, phone), profiles(full_name)')
      .eq('resident_id', residentId)
      .order('created_at', { ascending: false });

    if (error) return { error: error.message };
    return { data: (data || []).map(mapDbServiceBooking) };
  } catch (err: any) {
    return { error: err.message || 'Failed to fetch bookings.' };
  }
}

// ─── 4. Provider Dashboard Stats ─────────────────────────────────────────────

export interface MobileProviderDashboardData {
  newRequestsCount: number;
  todayJobsCount: number;
  monthCompletedCount: number;
  monthEarnings: number;
  newRequests: ServiceBooking[];
  todaySchedule: Array<{
    id: string;
    time: string;
    service: string;
    flat: string;
    resident: string;
    status: 'completed' | 'in_progress' | 'upcoming';
  }>;
  recentTransactions: Array<{
    id: string;
    service: string;
    flat: string;
    date: string;
    amount: number;
  }>;
}

export async function fetchProviderDashboardData(providerId: string): Promise<{ data?: MobileProviderDashboardData; error?: string }> {
  try {
    const { data: bookings, error } = await supabase
      .from('service_bookings')
      .select('*, profiles(full_name)')
      .eq('provider_id', providerId)
      .order('scheduled_at', { ascending: true });

    if (error) return { error: error.message };

    const allBookings = bookings || [];
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const pendingRequests = allBookings.filter((b) => b.status === 'pending');
    const mappedPending = pendingRequests.map(mapDbServiceBooking);

    const todayStr = now.toISOString().split('T')[0];
    const todayJobs = allBookings.filter((b) => {
      const schedDate = new Date(b.scheduled_at).toISOString().split('T')[0];
      return schedDate === todayStr && ['accepted', 'confirmed', 'in_progress', 'completed'].includes(b.status);
    });

    const todaySchedule = todayJobs.map((b) => {
      const d = new Date(b.scheduled_at);
      const timeStr = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
      let schedStatus: 'completed' | 'in_progress' | 'upcoming' = 'upcoming';
      if (b.status === 'completed') schedStatus = 'completed';
      else if (b.status === 'in_progress') schedStatus = 'in_progress';

      return {
        id: b.id,
        time: timeStr,
        service: b.service_title,
        flat: b.flat_number ? (b.block ? `${b.block}-${b.flat_number}` : b.flat_number) : 'N/A',
        resident: b.profiles?.full_name ?? 'Resident',
        status: schedStatus,
      };
    });

    const completedThisMonth = allBookings.filter((b) => {
      if (b.status !== 'completed') return false;
      const d = new Date(b.scheduled_at);
      return d >= startOfMonth && d <= now;
    });

    const monthEarnings = completedThisMonth.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);

    const allCompleted = allBookings
      .filter((b) => b.status === 'completed')
      .sort((a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime());

    const recentTransactions = allCompleted.slice(0, 5).map((b) => ({
      id: b.id,
      service: b.service_title,
      flat: b.flat_number ? (b.block ? `${b.block}-${b.flat_number}` : b.flat_number) : 'N/A',
      date: b.scheduled_at,
      amount: Number(b.amount) || 0,
    }));

    return {
      data: {
        newRequestsCount: pendingRequests.length,
        todayJobsCount: todayJobs.length,
        monthCompletedCount: completedThisMonth.length,
        monthEarnings,
        newRequests: mappedPending,
        todaySchedule,
        recentTransactions,
      },
    };
  } catch (err: any) {
    return { error: err.message || 'Failed to fetch provider dashboard stats.' };
  }
}

// ─── 5. Provider Requests ────────────────────────────────────────────────────

export async function fetchProviderRequests(providerId: string, filter?: string): Promise<{ data?: ServiceBooking[]; error?: string }> {
  try {
    let query = supabase
      .from('service_bookings')
      .select('*, profiles(full_name)')
      .eq('provider_id', providerId)
      .order('scheduled_at', { ascending: false });

    if (filter && ['pending', 'accepted', 'rejected', 'declined'].includes(filter)) {
      if (filter === 'rejected' || filter === 'declined') {
        query = query.in('status', ['rejected', 'declined']);
      } else if (filter === 'accepted') {
        query = query.in('status', ['accepted', 'confirmed']);
      } else {
        query = query.eq('status', filter);
      }
    }

    const { data, error } = await query;
    if (error) return { error: error.message };
    return { data: (data || []).map(mapDbServiceBooking) };
  } catch (err: any) {
    return { error: err.message || 'Failed to fetch provider requests.' };
  }
}

// ─── 6. Update Service Request (Accept / Reject) ─────────────────────────────

export async function updateServiceRequestStatus(
  bookingId: string,
  providerId: string,
  action: 'accepted' | 'rejected'
): Promise<{ success?: boolean; error?: string }> {
  try {
    const { data: currentBooking, error: fetchErr } = await supabase
      .from('service_bookings')
      .select('id, status, provider_id')
      .eq('id', bookingId)
      .eq('provider_id', providerId)
      .maybeSingle();

    if (fetchErr || !currentBooking) {
      return { error: 'Booking request not found.' };
    }

    const targetStatus: ServiceBookingStatus = action === 'accepted' ? 'accepted' : 'rejected';

    if (currentBooking.status === targetStatus) {
      return { success: true };
    }

    if (currentBooking.status !== 'pending') {
      return {
        error: `Cannot ${action} this booking because its current status is "${currentBooking.status}".`,
      };
    }

    const { error } = await supabase
      .from('service_bookings')
      .update({ status: targetStatus })
      .eq('id', bookingId)
      .eq('provider_id', providerId);

    if (error) return { error: error.message };
    return { success: true };
  } catch (err: any) {
    return { error: err.message || `Failed to ${action} request.` };
  }
}

// ─── 7. Provider Bookings ────────────────────────────────────────────────────

export async function fetchProviderBookings(providerId: string, filter?: string): Promise<{ data?: ServiceBooking[]; error?: string }> {
  try {
    let query = supabase
      .from('service_bookings')
      .select('*, profiles(full_name)')
      .eq('provider_id', providerId)
      .order('scheduled_at', { ascending: false });

    if (filter && ['accepted', 'confirmed', 'in_progress', 'completed', 'cancelled'].includes(filter)) {
      if (filter === 'accepted' || filter === 'confirmed') {
        query = query.in('status', ['accepted', 'confirmed']);
      } else {
        query = query.eq('status', filter);
      }
    }

    const { data, error } = await query;
    if (error) return { error: error.message };
    return { data: (data || []).map(mapDbServiceBooking) };
  } catch (err: any) {
    return { error: err.message || 'Failed to fetch provider bookings.' };
  }
}

// ─── 8. Update Service Booking Status (In Progress / Completed) ──────────────

export async function updateServiceBookingStatus(
  bookingId: string,
  providerId: string,
  status: 'in_progress' | 'completed' | 'cancelled'
): Promise<{ success?: boolean; error?: string }> {
  try {
    const { data: currentBooking, error: fetchErr } = await supabase
      .from('service_bookings')
      .select('id, status, provider_id')
      .eq('id', bookingId)
      .eq('provider_id', providerId)
      .maybeSingle();

    if (fetchErr || !currentBooking) {
      return { error: 'Booking not found.' };
    }

    if (currentBooking.status === status) {
      return { success: true };
    }

    if (status === 'completed') {
      if (
        currentBooking.status === 'pending' ||
        currentBooking.status === 'rejected' ||
        currentBooking.status === 'cancelled'
      ) {
        return {
          error: `Cannot complete booking with status "${currentBooking.status}". Accept the request first.`,
        };
      }
    }

    const { error } = await supabase
      .from('service_bookings')
      .update({ status })
      .eq('id', bookingId)
      .eq('provider_id', providerId);

    if (error) return { error: error.message };
    return { success: true };
  } catch (err: any) {
    return { error: err.message || 'Failed to update booking status.' };
  }
}
