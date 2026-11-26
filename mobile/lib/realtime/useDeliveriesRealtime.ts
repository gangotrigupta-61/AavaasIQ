import { useEffect } from 'react';
import { supabase } from '@/lib/supabase/client';
import type { DbDelivery } from '@/lib/supabase/types';

// ─── Resident: Subscribe to INSERT + UPDATE on their own deliveries ───────────

interface UseResidentDeliveriesRealtimeOptions {
  residentId: string | null | undefined;
  onInsert: (row: DbDelivery) => void;
  onUpdate: (row: DbDelivery) => void;
}

export function useResidentDeliveriesRealtime({
  residentId,
  onInsert,
  onUpdate,
}: UseResidentDeliveriesRealtimeOptions) {
  useEffect(() => {
    if (!residentId) return;

    const channelName = `deliveries:resident:${residentId}`;

    const channel = supabase
      .channel(channelName)
      .on<DbDelivery>(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'deliveries',
          filter: `resident_id=eq.${residentId}`,
        },
        (payload) => {
          onInsert(payload.new);
        },
      )
      .on<DbDelivery>(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'deliveries',
          filter: `resident_id=eq.${residentId}`,
        },
        (payload) => {
          onUpdate(payload.new);
        },
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn(`[ResidentDeliveriesRealtime] channel ${channelName} status:`, status);
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [residentId, onInsert, onUpdate]);
}

// ─── Security: Subscribe to INSERT and UPDATE events on deliveries in society ──

interface UseSecurityDeliveriesRealtimeOptions {
  societyId: string | null | undefined;
  onInsert: (row: DbDelivery) => void;
  onUpdate?: (row: DbDelivery) => void;
}

export function useSecurityDeliveriesRealtime({
  societyId,
  onInsert,
  onUpdate,
}: UseSecurityDeliveriesRealtimeOptions) {
  useEffect(() => {
    if (!societyId) return;

    const channelName = `deliveries:society:${societyId}`;

    const channel = supabase
      .channel(channelName)
      .on<DbDelivery>(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'deliveries',
          filter: `society_id=eq.${societyId}`,
        },
        (payload) => {
          onInsert(payload.new);
        },
      )
      .on<DbDelivery>(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'deliveries',
          filter: `society_id=eq.${societyId}`,
        },
        (payload) => {
          onUpdate?.(payload.new);
        },
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn(`[SecurityDeliveriesRealtime] channel ${channelName} status:`, status);
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [societyId, onInsert, onUpdate]);
}
