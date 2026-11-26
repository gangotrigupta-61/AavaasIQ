import { supabase } from '@/lib/supabase/client';
import type { DbMaintenanceRecord, MaintenanceStatus } from '@/lib/supabase/types';

export interface MobileMaintenanceRecord {
  id: string;
  residentId: string;
  societyId: string;
  residentName: string;
  flat: string;
  block?: string;
  title: string;
  amount: number;
  dueDate: string;
  paidAt?: string;
  status: MaintenanceStatus;
  paymentReference?: string;
  createdAt: string;
}

// ─── 1. Resident Maintenance ──────────────────────────────────────────────────

export async function fetchResidentMaintenance(
  residentId: string,
  residentName = 'Resident',
  flatDisplay = 'Assigned'
): Promise<{ data?: MobileMaintenanceRecord[]; error?: string }> {
  try {
    const { data, error } = await supabase
      .from('maintenance_records')
      .select('*')
      .eq('resident_id', residentId)
      .order('due_date', { ascending: false });

    if (error) return { error: error.message };

    const records: MobileMaintenanceRecord[] = (data as DbMaintenanceRecord[]).map((r) => ({
      id: r.id,
      residentId: r.resident_id,
      societyId: r.society_id,
      residentName,
      flat: flatDisplay,
      title: r.title,
      amount: Number(r.amount),
      dueDate: r.due_date || '',
      paidAt: r.paid_at || undefined,
      status: r.status,
      paymentReference: r.payment_reference || undefined,
      createdAt: r.created_at,
    }));

    return { data: records };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch maintenance bills.';
    return { error: message };
  }
}

// ─── 2. Simulate Payment (Resident) ───────────────────────────────────────────

export async function simulateResidentMaintenancePayment(
  recordId: string,
  residentId: string
): Promise<{ success?: boolean; paymentReference?: string; error?: string }> {
  const paymentRef = `UPI-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

  try {
    // Attempt 1: RPC function record_simulated_payment
    const { data: rpcData, error: rpcError } = await supabase.rpc(
      'record_simulated_payment',
      {
        p_record_id: recordId,
        p_payment_ref: paymentRef,
      }
    );

    if (!rpcError && rpcData?.success) {
      return { success: true, paymentReference: paymentRef };
    }

    // Attempt 2: Direct update fallback
    const now = new Date().toISOString();
    const { error: updateError } = await supabase
      .from('maintenance_records')
      .update({
        status: 'paid',
        paid_at: now,
        payment_reference: paymentRef,
      })
      .eq('id', recordId)
      .eq('resident_id', residentId);

    if (updateError) {
      return { error: `Payment failed: ${updateError.message}` };
    }

    return { success: true, paymentReference: paymentRef };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Payment simulation failed.';
    return { error: message };
  }
}

// ─── 3. Admin Maintenance ─────────────────────────────────────────────────────

export async function fetchAdminMaintenance(
  societyId: string
): Promise<{ data?: MobileMaintenanceRecord[]; error?: string }> {
  try {
    const { data, error } = await supabase
      .from('maintenance_records')
      .select(`
        *,
        resident:profiles!resident_id(full_name)
      `)
      .eq('society_id', societyId)
      .order('due_date', { ascending: false });

    if (error) return { error: error.message };

    const rows = data || [];
    const residentIds = Array.from(new Set(rows.map((r: { resident_id: string }) => r.resident_id)));
    const flatMap: Record<string, { flat: string; block: string }> = {};

    if (residentIds.length > 0) {
      const { data: members } = await supabase
        .from('society_memberships')
        .select('user_id, flat_number, block')
        .eq('society_id', societyId)
        .in('user_id', residentIds);

      if (members) {
        for (const m of members) {
          flatMap[m.user_id] = {
            flat: m.flat_number || '—',
            block: m.block || '—',
          };
        }
      }
    }

    interface JoinedMaintenanceRow extends DbMaintenanceRecord {
      resident?: { full_name: string | null } | null;
    }

    const records: MobileMaintenanceRecord[] = (rows as unknown as JoinedMaintenanceRow[]).map((r) => ({
      id: r.id,
      residentId: r.resident_id,
      societyId: r.society_id,
      residentName: r.resident?.full_name || 'Resident',
      flat: flatMap[r.resident_id]?.flat || '—',
      block: flatMap[r.resident_id]?.block || '—',
      title: r.title,
      amount: Number(r.amount),
      dueDate: r.due_date || '',
      status: r.status,
      paymentReference: r.payment_reference || undefined,
      paidAt: r.paid_at || undefined,
      createdAt: r.created_at,
    }));

    return { data: records };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch admin maintenance.';
    return { error: message };
  }
}

// ─── 4. Create Maintenance Record (Admin) ─────────────────────────────────────

export async function createAdminMaintenanceRecord(input: {
  societyId: string;
  residentId: string;
  title: string;
  amount: number;
  dueDate: string;
}): Promise<{ success?: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from('maintenance_records')
      .insert({
        society_id: input.societyId,
        resident_id: input.residentId,
        title: input.title.trim(),
        amount: input.amount,
        due_date: input.dueDate,
        status: 'pending',
      });

    if (error) return { error: error.message };
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create bill.';
    return { error: message };
  }
}
