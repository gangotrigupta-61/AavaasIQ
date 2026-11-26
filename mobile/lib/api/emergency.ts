import { supabase } from '@/lib/supabase/client';
import type { DbEmergencyContact } from '@/lib/supabase/types';

export interface MobileEmergencyContact {
  id: string;
  societyId: string;
  name: string;
  category: string;
  phone: string;
  availableHours: string;
  description: string;
  isActive: boolean;
}

export async function fetchEmergencyContacts(
  societyId?: string | null
): Promise<{ data?: MobileEmergencyContact[]; error?: string }> {
  try {
    let query = supabase
      .from('emergency_contacts')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (societyId) {
      query = query.eq('society_id', societyId);
    }

    const { data, error } = await query;
    if (error) return { error: error.message };

    const contacts: MobileEmergencyContact[] = ((data as DbEmergencyContact[]) || []).map((c) => ({
      id: c.id,
      societyId: c.society_id,
      name: c.name,
      category: c.category,
      phone: c.phone,
      availableHours: c.available_hours,
      description: c.description || '',
      isActive: c.is_active,
    }));

    return { data: contacts };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch emergency contacts.';
    return { error: message };
  }
}
