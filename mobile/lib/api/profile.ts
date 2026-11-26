import { supabase } from '@/lib/supabase/client';

export async function updateUserProfile(
  userId: string,
  data: { fullName?: string; phone?: string }
): Promise<{ success: boolean; error?: string }> {
  try {
    const updates: { full_name?: string; phone?: string | null; updated_at: string } = {
      updated_at: new Date().toISOString(),
    };

    if (data.fullName !== undefined) {
      const trimmed = data.fullName.trim();
      if (!trimmed) {
        return { success: false, error: 'Full name cannot be empty.' };
      }
      updates.full_name = trimmed;
    }

    if (data.phone !== undefined) {
      const trimmedPhone = data.phone.trim();
      updates.phone = trimmedPhone || null;
    }

    const { error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', userId);

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to update profile.' };
  }
}
