import { supabase } from '@/lib/supabase/client';
import type { Visitor } from '@/lib/types';
import type { DbVisitor, VisitorStatus } from '@/lib/supabase/types';
import type { MobileUserProfile } from '@/lib/auth/AuthContext';

function mapDbVisitorToVisitor(
  db: DbVisitor,
  residentName = 'Resident',
  flatNo = ''
): Visitor {
  return {
    id: db.id,
    residentId: db.resident_id,
    societyId: db.society_id,
    name: db.visitor_name,
    purpose: (db.purpose as Visitor['purpose']) || 'guest',
    flatNo,
    residentName,
    visitDate: db.visit_date ?? undefined,
    expectedAt: db.expected_arrival ?? undefined,
    arrivedAt: db.arrived_at ?? undefined,
    exitedAt: db.exited_at ?? undefined,
    status: db.status,
    phone: db.visitor_phone ?? undefined,
    passCode: db.pass_code ?? undefined,
  };
}

// ─── 1. Get Resident Visitors ────────────────────────────────────────────────

export async function fetchResidentVisitors(
  residentId: string,
  residentName = 'Resident',
  flatDisplay = ''
): Promise<{ data?: Visitor[]; error?: string }> {
  try {
    const { data, error } = await supabase
      .from('visitors')
      .select('*')
      .eq('resident_id', residentId)
      .order('created_at', { ascending: false });

    if (error) return { error: error.message };

    const visitors = (data as DbVisitor[]).map((row) =>
      mapDbVisitorToVisitor(row, residentName, flatDisplay)
    );
    return { data: visitors };
  } catch (err: any) {
    return { error: err.message || 'Failed to fetch visitors.' };
  }
}

// ─── 2. Create Visitor (Resident) ─────────────────────────────────────────────

export async function createResidentVisitor(
  input: {
    name: string;
    purpose?: string;
    phone?: string;
    date?: string;
    time?: string;
  },
  profile: MobileUserProfile
): Promise<{ success?: boolean; data?: Visitor; error?: string }> {
  try {
    const name = input.name?.trim();
    if (!name || name.length < 2 || name.length > 100) {
      return { error: 'Visitor name must be between 2 and 100 characters.' };
    }
    if (!profile.societyId) {
      return { error: 'Active society membership required.' };
    }

    let expectedArrival: string | null = null;
    if (input.date) {
      const timeStr = input.time || '12:00';
      const parsedDate = new Date(`${input.date}T${timeStr}:00`);
      if (!isNaN(parsedDate.getTime())) {
        expectedArrival = parsedDate.toISOString();
      }
    }

    const flatDisplay = profile.block
      ? `${profile.block}-${profile.flatNumber || ''}`
      : (profile.flatNumber || '');

    const insertPayload = {
      resident_id: profile.id,
      society_id: profile.societyId,
      visitor_name: name,
      visitor_phone: input.phone?.trim() || null,
      purpose: (input.purpose || 'guest') as Visitor['purpose'],
      visit_date: input.date || new Date().toISOString().split('T')[0],
      expected_arrival: expectedArrival,
      pass_code: Math.floor(1000 + Math.random() * 9000).toString(),
      status: 'expected' as VisitorStatus,
    };

    const { data, error } = await supabase
      .from('visitors')
      .insert(insertPayload)
      .select('*')
      .single();

    if (error) return { error: error.message };

    return {
      success: true,
      data: mapDbVisitorToVisitor(data as DbVisitor, profile.fullName, flatDisplay),
    };
  } catch (err: any) {
    return { error: err.message || 'Failed to register visitor.' };
  }
}

// ─── 3. Get Security Visitors ─────────────────────────────────────────────────

export async function fetchSecurityVisitors(societyId: string): Promise<{ data?: Visitor[]; error?: string }> {
  try {
    const { data, error } = await supabase
      .from('visitors')
      .select(`
        *,
        profiles:resident_id (
          full_name
        )
      `)
      .eq('society_id', societyId)
      .order('created_at', { ascending: false });

    if (error) return { error: error.message };

    // Fetch society memberships for flat numbers
    const { data: memberships } = await supabase
      .from('society_memberships')
      .select('user_id, flat_number, block')
      .eq('society_id', societyId);

    const membershipMap = new Map<string, { flat_number: string | null; block: string | null }>();
    (memberships || []).forEach((m) => {
      if (m.user_id) membershipMap.set(m.user_id, m);
    });

    interface JoinedVisitorRow extends DbVisitor {
      profiles?: { full_name: string | null } | null;
    }

    const visitors = ((data as unknown as JoinedVisitorRow[]) || []).map((row) => {
      const prof = row.profiles;
      const mem = row.resident_id ? membershipMap.get(row.resident_id) : undefined;
      const flatNo = mem?.flat_number
        ? (mem.block ? `${mem.block}-${mem.flat_number}` : mem.flat_number)
        : 'Flat';
      return mapDbVisitorToVisitor(row, prof?.full_name || 'Resident', flatNo);
    });

    return { data: visitors };
  } catch (err: any) {
    return { error: err.message || 'Failed to fetch gate visitors.' };
  }
}

// ─── 4. Update Visitor Status (Security) ──────────────────────────────────────

export async function updateVisitorStatus(
  visitorId: string,
  societyId: string,
  newStatus: VisitorStatus
): Promise<{ success?: boolean; error?: string }> {
  try {
    const validStatuses: VisitorStatus[] = ['expected', 'approved', 'inside', 'exited', 'rejected'];
    if (!validStatuses.includes(newStatus)) {
      return { error: 'Invalid visitor status.' };
    }

    const updateData: Partial<DbVisitor> = { status: newStatus };
    if (newStatus === 'inside') {
      updateData.arrived_at = new Date().toISOString();
    } else if (newStatus === 'exited') {
      updateData.exited_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from('visitors')
      .update(updateData)
      .eq('id', visitorId)
      .eq('society_id', societyId);

    if (error) return { error: error.message };
    return { success: true };
  } catch (err: any) {
    return { error: err.message || 'Failed to update visitor status.' };
  }
}

// ─── 5. Create Security Visitor (Walk-in) ─────────────────────────────────────

export async function createSecurityVisitor(
  input: {
    name: string;
    flatNo: string;
    block?: string;
    residentName?: string;
    purpose?: string;
    phone?: string;
  },
  societyId: string
): Promise<{ success?: boolean; data?: Visitor; error?: string }> {
  try {
    const name = input.name?.trim();
    if (!name || name.length < 2) {
      return { error: 'Visitor name is required.' };
    }

    // Try finding resident id by flat
    let targetResidentId: string | null = null;
    let residentName = input.residentName || 'Resident';
    let matchedBlock = input.block || null;
    let matchedFlat = input.flatNo.trim();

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
      // Find any resident in society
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

    const insertPayload = {
      resident_id: targetResidentId,
      society_id: societyId,
      visitor_name: name,
      visitor_phone: input.phone?.trim() || null,
      purpose: (input.purpose || 'guest') as Visitor['purpose'],
      visit_date: new Date().toISOString().split('T')[0],
      pass_code: Math.floor(1000 + Math.random() * 9000).toString(),
      status: 'inside' as VisitorStatus,
      arrived_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('visitors')
      .insert(insertPayload)
      .select('*')
      .single();

    if (error) return { error: error.message };

    return {
      success: true,
      data: mapDbVisitorToVisitor(data as DbVisitor, residentName, displayFlat),
    };
  } catch (err: any) {
    return { error: err.message || 'Failed to create visitor entry.' };
  }
}
