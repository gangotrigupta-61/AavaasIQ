import { useEffect } from 'react';
import { supabase } from '@/lib/supabase/client';
import type { DbServiceProvider } from '@/lib/supabase/types';

interface UseServiceProvidersRealtimeOptions {
  societyId: string | null | undefined;
  onChanged: () => void;
}

export function useServiceProvidersRealtime({
  societyId,
  onChanged,
}: UseServiceProvidersRealtimeOptions) {
  useEffect(() => {
    if (!societyId) return;

    const channelName = `service_providers:society:${societyId}`;

    const channel = supabase
      .channel(channelName)
      .on<DbServiceProvider>(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'service_providers',
          filter: `society_id=eq.${societyId}`,
        },
        () => {
          onChanged();
        },
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn(`[ServiceProvidersRealtime] channel ${channelName} status:`, status);
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [societyId, onChanged]);
}
