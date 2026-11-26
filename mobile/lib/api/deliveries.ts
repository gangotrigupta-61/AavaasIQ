import { supabase } from '@/lib/supabase/client';
import type { Delivery } from '@/lib/types';
import type { DbDelivery, DeliveryStatus } from '@/lib/supabase/types';
import type { MobileUserProfile } from '@/lib/auth/AuthContext';

function mapDbDeliveryToDelivery(
  db: DbDelivery & { flat_number?: string | null; sender_name?: string | null },
  residentName?: string,
  flatNo?: string
): Delivery {
  const resolvedFlat = db.flat_number || flatNo || 'Flat';
  const resolvedProvider = db.sender_name || db.courier_name || 'Courier';

  return {
    id: db.id,
    residentId: db.resident_id,
    societyId: db.society_id,
    provider: resolvedProvider,
    trackingId: db.tracking_number || `PKG-${db.id.slice(0, 8).toUpperCase()}`,
    description: db.description || 'Package',
    deliveryDate: db.delivery_date ?? undefined,
    arrivedAt: db.received_at ?? db.created_at ?? undefined,
    collectedAt: db.collected_at ?? undefined,
    status: db.status,
    rawStatus: db.status,
    flatNo: resolvedFlat,
    residentName: residentName || 'Resident',
  };
}

// ─── 1. Get Resident Deliveries ───────────────────────────────────────────────

export async function fetchResidentDeliveries(
  residentId: string,
  residentName = 'Resident',
  flatDisplay = 'Flat'
): Promise<{ data?: Delivery[]; error?: string }> {
  try {
    const { data, error } = await supabase
      .from('deliveries')
      .select('*')
      .eq('resident_id', residentId)
      .order('created_at', { ascending: false });

    if (error) return { error: error.message };

    const deliveries = (data as (DbDelivery & { flat_number?: string | null })[]).map((row) =>
      mapDbDeliveryToDelivery(row, residentName, row.flat_number || flatDisplay)
    );
    return { data: deliveries };
  } catch (err: any) {
    return { error: err.message || 'Failed to fetch deliveries.' };
  }
}

// ─── 2. Confirm Delivery Collection (Resident) ────────────────────────────────

export async function confirmDeliveryCollection(
  deliveryId: string,
  residentId: string
): Promise<{ success?: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from('deliveries')
      .update({
        status: 'collected',
        collected_at: new Date().toISOString(),
      })
      .eq('id', deliveryId)
      .eq('resident_id', residentId);

    if (error) return { error: error.message };
    return { success: true };
  } catch (err: any) {
    return { error: err.message || 'Failed to confirm collection.' };
  }
}

// ─── 3. Get Security Deliveries ───────────────────────────────────────────────

export async function fetchSecurityDeliveries(societyId: string): Promise<{ data?: Delivery[]; error?: string }> {
  try {
    const { data, error } = await supabase
      .from('deliveries')
      .select(`
        *,
        profiles:resident_id (
          full_name
        )
      `)
      .eq('society_id', societyId)
      .order('created_at', { ascending: false });

    if (error) return { error: error.message };

    const { data: memberships } = await supabase
      .from('society_memberships')
      .select('user_id, flat_number, block')
      .eq('society_id', societyId);

    const membershipMap = new Map<string, { flat_number: string | null; block: string | null }>();
    (memberships || []).forEach((m) => {
      if (m.user_id) membershipMap.set(m.user_id, m);
    });

    interface JoinedDeliveryRow extends DbDelivery {
      flat_number?: string | null;
      sender_name?: string | null;
      profiles?: { full_name: string | null } | null;
    }

    const deliveries = ((data as unknown as JoinedDeliveryRow[]) || []).map((row) => {
      const prof = row.profiles;
      const mem = row.resident_id ? membershipMap.get(row.resident_id) : undefined;
      const flatNo = row.flat_number || (mem?.flat_number
        ? (mem.block ? `${mem.block}-${mem.flat_number}` : `${mem.flat_number}`)
        : 'Flat');
      return mapDbDeliveryToDelivery(row, prof?.full_name || 'Resident', flatNo);
    });

    return { data: deliveries };
  } catch (err: any) {
    return { error: err.message || 'Failed to fetch deliveries.' };
  }
}

// ─── 4. Create Delivery (Security) ────────────────────────────────────────────

export async function createSecurityDelivery(
  input: {
    provider: string;
    flatNo: string;
    block?: string;
    residentName?: string;
    description?: string;
  },
  societyId: string
): Promise<{ success?: boolean; data?: Delivery; error?: string }> {
  try {
    const provider = input.provider?.trim();
    const flatNoInput = input.flatNo?.trim();
    if (!provider) return { error: 'Delivery provider/courier is required.' };
    if (!flatNoInput) return { error: 'Flat number is required.' };

    let targetResidentId: string | null = null;
    let residentName = input.residentName || 'Resident';
    let matchedBlock = input.block || null;
    let matchedFlat = flatNoInput;

    const { data: memberMatches } = await supabase
      .from('society_memberships')
      .select('user_id, flat_number, block, profiles:profiles!society_memberships_user_id_fkey(full_name)')
      .eq('society_id', societyId)
      .eq('status', 'active')
      .ilike('flat_number', matchedFlat)
      .limit(1);

    if (memberMatches && memberMatches.length > 0) {
      targetResidentId = memberMatches[0].user_id;
      matchedBlock = memberMatches[0].block || matchedBlock;
      // @ts-ignore
      if (memberMatches[0].profiles?.full_name) {
        // @ts-ignore
        residentName = memberMatches[0].profiles.full_name;
      }
    }

    if (!targetResidentId) {
      const { data: fallbackMem } = await supabase
        .from('society_memberships')
        .select('user_id')
        .eq('society_id', societyId)
        .eq('status', 'active')
        .limit(1)
        .maybeSingle();
      targetResidentId = fallbackMem?.user_id || null;
    }

    if (!targetResidentId) {
      return { error: 'No active resident found for this flat.' };
    }

    const displayFlat = matchedBlock ? `${matchedBlock}-${matchedFlat}` : matchedFlat;
    const trackingNumber = `PKG-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    const insertPayload = {
      resident_id: targetResidentId,
      society_id: societyId,
      courier_name: provider,
      tracking_number: trackingNumber,
      description: input.description?.trim() || 'Package',
      delivery_date: new Date().toISOString().split('T')[0],
      status: 'expected' as DeliveryStatus,
      received_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('deliveries')
      .insert(insertPayload)
      .select('*')
      .single();

    if (error) return { error: error.message };

    return {
      success: true,
      data: mapDbDeliveryToDelivery(data as DbDelivery, residentName, displayFlat),
    };
  } catch (err: any) {
    return { error: err.message || 'Failed to log delivery.' };
  }
}

// ─── 5. Update Delivery Status (Security) ─────────────────────────────────────

export async function updateDeliveryStatus(
  deliveryId: string,
  societyId: string,
  newStatus: DeliveryStatus
): Promise<{ success?: boolean; error?: string }> {
  try {
    const validStatuses: DeliveryStatus[] = ['expected', 'received', 'collected', 'returned'];
    if (!validStatuses.includes(newStatus)) {
      return { error: 'Invalid delivery status.' };
    }

    const updateData: Partial<DbDelivery> = { status: newStatus };
    if (newStatus === 'received') {
      updateData.received_at = new Date().toISOString();
    } else if (newStatus === 'collected') {
      updateData.collected_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from('deliveries')
      .update(updateData)
      .eq('id', deliveryId)
      .eq('society_id', societyId);

    if (error) return { error: error.message };
    return { success: true };
  } catch (err: any) {
    return { error: err.message || 'Failed to update delivery status.' };
  }
}
