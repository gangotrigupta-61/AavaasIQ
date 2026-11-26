import { supabase } from '@/lib/supabase/client';
import type { Complaint, ComplaintPriority, ComplaintStatus } from '@/lib/types';
import type { DbComplaint } from '@/lib/supabase/types';

export interface CreateComplaintInput {
  residentId: string;
  societyId: string;
  title: string;
  category: string;
  description: string;
  priority: ComplaintPriority;
}

// ─── 1. Fetch Resident Complaints ─────────────────────────────────────────────

export async function fetchResidentComplaints(
  residentId: string,
  residentName = 'Resident',
  flatDisplay = 'Assigned'
): Promise<{ data?: Complaint[]; error?: string }> {
  try {
    const { data, error } = await supabase
      .from('complaints')
      .select('*')
      .eq('resident_id', residentId)
      .order('created_at', { ascending: false });

    if (error) return { error: error.message };

    const mapped: Complaint[] = (data as DbComplaint[]).map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description || '',
      category: c.category,
      status: c.status,
      priority: c.priority,
      residentId: c.resident_id,
      residentName,
      flat: flatDisplay,
      societyId: c.society_id,
      assignedTo: c.assigned_to,
      createdAt: c.created_at,
      updatedAt: c.updated_at,
      resolvedAt: c.resolved_at,
    }));

    return { data: mapped };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch complaints.';
    return { error: message };
  }
}

// ─── 2. Create Complaint (Resident) ───────────────────────────────────────────

export async function createResidentComplaint(
  input: CreateComplaintInput,
  residentName = 'Resident',
  flatDisplay = 'Assigned'
): Promise<{ data?: Complaint; error?: string }> {
  const title = input.title?.trim();
  const description = input.description?.trim();
  const category = input.category?.trim().toLowerCase();

  if (!title || title.length < 3) {
    return { error: 'Title must be at least 3 characters.' };
  }
  if (!description || description.length < 5) {
    return { error: 'Description must be at least 5 characters.' };
  }

  try {
    const { data, error } = await supabase
      .from('complaints')
      .insert({
        resident_id: input.residentId,
        society_id: input.societyId,
        category,
        title,
        description,
        priority: input.priority || 'medium',
        status: 'open',
      })
      .select()
      .single();

    if (error || !data) {
      return { error: error?.message || 'Failed to create complaint.' };
    }

    const c = data as DbComplaint;
    const complaint: Complaint = {
      id: c.id,
      title: c.title,
      description: c.description || '',
      category: c.category,
      status: c.status,
      priority: c.priority,
      residentId: c.resident_id,
      residentName,
      flat: flatDisplay,
      societyId: c.society_id,
      assignedTo: c.assigned_to,
      createdAt: c.created_at,
      updatedAt: c.updated_at,
      resolvedAt: c.resolved_at,
    };

    return { data: complaint };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create complaint.';
    return { error: message };
  }
}

// ─── 3. Fetch Admin Complaints ────────────────────────────────────────────────

export async function fetchAdminComplaints(
  societyId: string
): Promise<{ data?: Complaint[]; error?: string }> {
  try {
    const { data, error } = await supabase
      .from('complaints')
      .select(`
        *,
        resident:profiles!resident_id(full_name)
      `)
      .eq('society_id', societyId)
      .order('created_at', { ascending: false });

    if (error) return { error: error.message };

    const rows = data || [];
    const residentIds = Array.from(new Set(rows.map((r: { resident_id: string }) => r.resident_id)));
    const flatMap: Record<string, string> = {};

    if (residentIds.length > 0) {
      const { data: members } = await supabase
        .from('society_memberships')
        .select('user_id, flat_number, block')
        .eq('society_id', societyId)
        .in('user_id', residentIds);

      if (members) {
        for (const m of members) {
          flatMap[m.user_id] = m.flat_number
            ? (m.block ? `Flat ${m.block}-${m.flat_number}` : `Flat ${m.flat_number}`)
            : '—';
        }
      }
    }

    interface JoinedComplaintRow extends DbComplaint {
      resident?: { full_name: string | null } | null;
    }

    const mapped: Complaint[] = (rows as unknown as JoinedComplaintRow[]).map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description || '',
      category: c.category,
      status: c.status,
      priority: c.priority,
      residentId: c.resident_id,
      residentName: c.resident?.full_name || 'Resident',
      flat: flatMap[c.resident_id] || '—',
      societyId: c.society_id,
      assignedTo: c.assigned_to,
      createdAt: c.created_at,
      updatedAt: c.updated_at,
      resolvedAt: c.resolved_at,
    }));

    return { data: mapped };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch complaints.';
    return { error: message };
  }
}

// ─── 4. Update Complaint Status (Admin) ───────────────────────────────────────

export async function updateAdminComplaintStatus(
  complaintId: string,
  newStatus: ComplaintStatus
): Promise<{ success?: boolean; error?: string }> {
  try {
    const updatePayload: { status: ComplaintStatus; resolved_at?: string | null } = {
      status: newStatus,
    };
    if (newStatus === 'resolved' || newStatus === 'closed') {
      updatePayload.resolved_at = new Date().toISOString();
    } else {
      updatePayload.resolved_at = null;
    }

    const { error } = await supabase
      .from('complaints')
      .update(updatePayload)
      .eq('id', complaintId);

    if (error) return { error: error.message };
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update complaint status.';
    return { error: message };
  }
}

// ─── 5. Update Complaint Priority (Admin) ─────────────────────────────────────

export async function updateAdminComplaintPriority(
  complaintId: string,
  newPriority: ComplaintPriority
): Promise<{ success?: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from('complaints')
      .update({ priority: newPriority })
      .eq('id', complaintId);

    if (error) return { error: error.message };
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update priority.';
    return { error: message };
  }
}
