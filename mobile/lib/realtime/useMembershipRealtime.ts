import { useEffect } from 'react';
import { supabase } from '@/lib/supabase/client';
import type { SocietyMembership } from '@/lib/supabase/types';

interface UseResidentMembershipRealtimeOptions {
  userId: string | null | undefined;
  onUpdate: (membership: SocietyMembership) => void;
}

export function useResidentMembershipRealtime({
  userId,
  onUpdate,
}: UseResidentMembershipRealtimeOptions) {
  useEffect(() => {
    if (!userId) return;

    const channelName = `membership:user:${userId}`;

    const channel = supabase
      .channel(channelName)
      .on<SocietyMembership>(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'society_memberships',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          onUpdate(payload.new);
        }
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn(`[ResidentMembershipRealtime] channel ${channelName} status:`, status);
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, onUpdate]);
}

interface UseAdminMembershipsRealtimeOptions {
  societyId: string | null | undefined;
  onChange: () => void;
}

export function useAdminMembershipsRealtime({
  societyId,
  onChange,
}: UseAdminMembershipsRealtimeOptions) {
  useEffect(() => {
    if (!societyId) return;

    const channelName = `memberships:society:${societyId}`;

    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'society_memberships',
          filter: `society_id=eq.${societyId}`,
        },
        () => {
          onChange();
        }
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn(`[AdminMembershipsRealtime] channel ${channelName} status:`, status);
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [societyId, onChange]);
}
