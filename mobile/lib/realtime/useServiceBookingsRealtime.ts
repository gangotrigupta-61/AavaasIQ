import { useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase/client';
import type { DbServiceBooking } from '@/lib/supabase/types';

// ─── Provider: Subscribe to INSERT + UPDATE on their assigned bookings ───────

interface UseProviderBookingsRealtimeOptions {
  providerId: string | null | undefined;
  onInsert: (row: DbServiceBooking) => void;
  onUpdate?: (row: DbServiceBooking) => void;
}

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
