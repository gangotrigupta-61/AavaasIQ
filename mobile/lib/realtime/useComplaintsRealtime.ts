import { useEffect } from 'react';
import { supabase } from '@/lib/supabase/client';
import type { DbComplaint } from '@/lib/supabase/types';

interface UseResidentComplaintsRealtimeOptions {
  residentId: string | null | undefined;
  onChange: () => void;
}

export function useResidentComplaintsRealtime({
  residentId,
  onChange,
}: UseResidentComplaintsRealtimeOptions) {
  useEffect(() => {
    if (!residentId) return;

    const channelName = `complaints:resident:${residentId}`;

    const channel = supabase
      .channel(channelName)
      .on<DbComplaint>(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'complaints',
          filter: `resident_id=eq.${residentId}`,
        },
        () => {
          onChange();
        }
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn(`[ResidentComplaintsRealtime] channel ${channelName} status:`, status);
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [residentId, onChange]);
}

interface UseAdminComplaintsRealtimeOptions {
  societyId: string | null | undefined;
  onChange: () => void;
}

export function useAdminComplaintsRealtime({
  societyId,
  onChange,
}: UseAdminComplaintsRealtimeOptions) {
  useEffect(() => {
    if (!societyId) return;

    const channelName = `complaints:society:${societyId}`;

    const channel = supabase
      .channel(channelName)
      .on<DbComplaint>(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'complaints',
          filter: `society_id=eq.${societyId}`,
        },
        () => {
          onChange();
        }
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn(`[AdminComplaintsRealtime] channel ${channelName} status:`, status);
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [societyId, onChange]);
}
