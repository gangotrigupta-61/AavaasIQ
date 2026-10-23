'use client';

import { useEffect, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { DbServiceProvider } from '@/lib/supabase/types';

// ─── Realtime: Subscribe to INSERT/UPDATE/DELETE events on service_providers ──

interface UseServiceProvidersRealtimeOptions {
  /**
   * The society_id to filter events. Only events for this society will trigger
   * the callback. When null/undefined, the subscription is not created.
   */
  societyId: string | null | undefined;
  /**
   * Called whenever the service_providers table changes for this society.
   * The consumer should refetch the full provider list from the server action
   * to get a clean, RLS-filtered, properly-mapped result set.
   */
  onChanged: () => void;
}

/**
 * Subscribes to postgres_changes on public.service_providers filtered by
 * society_id. Fires on INSERT, UPDATE, and DELETE so the UI can refetch
 * the provider list in real time.
 *
 * RLS policies are respected by the Supabase Realtime layer, so residents
 * from Society A will never receive events for Society B's providers.
 */
export function useServiceProvidersRealtime({
  societyId,
  onChanged,
}: UseServiceProvidersRealtimeOptions) {
  // Stabilise the callback reference to avoid re-subscribing on every render
  const stableOnChanged = useCallback(() => {
    onChanged();
  }, [onChanged]);

  useEffect(() => {
    if (!societyId) return;

    const supabase = createClient();
    const channelName = `service_providers:society:${societyId}`;

    const channel = supabase
      .channel(channelName)
      .on<DbServiceProvider>(
        'postgres_changes',
        {
          event: '*',           // INSERT, UPDATE, DELETE
          schema: 'public',
          table: 'service_providers',
          filter: `society_id=eq.${societyId}`,
        },
        () => {
          stableOnChanged();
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
  }, [societyId, stableOnChanged]);
}
