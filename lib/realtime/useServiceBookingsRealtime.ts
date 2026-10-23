'use client';

import { useEffect, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { DbServiceBooking } from '@/lib/supabase/types';

// ─── Provider: Subscribe to INSERT + UPDATE on their assigned bookings ───────

interface UseProviderBookingsRealtimeOptions {
  providerId: string | null | undefined;
  onInsert: (row: DbServiceBooking) => void;
  onUpdate?: (row: DbServiceBooking) => void;
}

/**
 * Subscribes to events on public.service_bookings filtered by
 * provider_id = providerId.
 *
 * INSERT: Fires when a resident creates a new service booking for this provider.
 * UPDATE: Fires when a booking status changes (e.g. completed, cancelled).
 *
 * Provider only sees bookings assigned to them — RLS and the filter both
 * ensure no cross-provider data leakage.
 */
export function useProviderBookingsRealtime({
  providerId,
  onInsert,
  onUpdate,
}: UseProviderBookingsRealtimeOptions) {
  const stableOnInsert = useCallback((row: DbServiceBooking) => {
    onInsert(row);
  }, [onInsert]);

  const stableOnUpdate = useCallback((row: DbServiceBooking) => {
    onUpdate?.(row);
  }, [onUpdate]);

  useEffect(() => {
    if (!providerId) return;

    const supabase = createClient();
    const channelName = `service_bookings:provider:${providerId}`;

    let channel = supabase
      .channel(channelName)
      .on<DbServiceBooking>(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'service_bookings',
          filter: `provider_id=eq.${providerId}`,
        },
        (payload) => {
          stableOnInsert(payload.new);
        },
      );

    if (onUpdate) {
      channel = channel.on<DbServiceBooking>(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'service_bookings',
          filter: `provider_id=eq.${providerId}`,
        },
        (payload) => {
          stableOnUpdate(payload.new);
        },
      );
    }

    channel.subscribe((status) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.warn(`[ProviderBookingsRealtime] channel ${channelName} status:`, status);
      }
    });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [providerId, stableOnInsert, stableOnUpdate, onUpdate]);
}

// ─── Resident: Subscribe to UPDATE + INSERT on their own service bookings ─────

interface UseResidentBookingsRealtimeOptions {
  residentId: string | null | undefined;
  onUpdate: (row: DbServiceBooking) => void;
  onInsert?: (row: DbServiceBooking) => void;
}

/**
 * Subscribes to postgres_changes on public.service_bookings filtered by
 * resident_id = residentId.
 *
 * UPDATE: Fires in real time when a provider accepts, rejects, or completes a booking.
 * INSERT: Fires if a booking is created or recorded for this resident.
 *
 * Resident only receives events for their own bookings — database RLS enforces this
 * at the Realtime layer; the client-side filter provides defence-in-depth.
 */
export function useResidentBookingsRealtime({
  residentId,
  onUpdate,
  onInsert,
}: UseResidentBookingsRealtimeOptions) {
  const stableOnUpdate = useCallback((row: DbServiceBooking) => {
    onUpdate(row);
  }, [onUpdate]);

  const stableOnInsert = useCallback((row: DbServiceBooking) => {
    onInsert?.(row);
  }, [onInsert]);

  useEffect(() => {
    if (!residentId) return;

    const supabase = createClient();
    const channelName = `service_bookings:resident:${residentId}`;

    let channel = supabase
      .channel(channelName)
      .on<DbServiceBooking>(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'service_bookings',
          filter: `resident_id=eq.${residentId}`,
        },
        (payload) => {
          stableOnUpdate(payload.new);
        },
      );

    if (onInsert) {
      channel = channel.on<DbServiceBooking>(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'service_bookings',
          filter: `resident_id=eq.${residentId}`,
        },
        (payload) => {
          stableOnInsert(payload.new);
        },
      );
    }

    channel.subscribe((status) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.warn(`[ResidentBookingsRealtime] channel ${channelName} status:`, status);
      }
    });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [residentId, stableOnUpdate, stableOnInsert, onInsert]);
}
