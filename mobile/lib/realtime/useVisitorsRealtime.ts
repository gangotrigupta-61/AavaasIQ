import { useEffect } from 'react';
import { supabase } from '@/lib/supabase/client';
import type { DbVisitor } from '@/lib/supabase/types';

// ─── Resident: Subscribe to UPDATE events on their own visitors ───────────────

interface UseResidentVisitorsRealtimeOptions {
  residentId: string | null | undefined;
  onUpdate: (row: DbVisitor) => void;
}

export function useResidentVisitorsRealtime({
  residentId,
  onUpdate,
}: UseResidentVisitorsRealtimeOptions) {
  useEffect(() => {
    if (!residentId) return;

    const channelName = `visitors:resident:${residentId}`;

    const channel = supabase
      .channel(channelName)
      .on<DbVisitor>(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'visitors',
          filter: `resident_id=eq.${residentId}`,
        },
        (payload) => {
          onUpdate(payload.new);
        },
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn(`[ResidentVisitorsRealtime] channel ${channelName} status:`, status);
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [residentId, onUpdate]);
}

// ─── Security: Subscribe to INSERT + UPDATE events on society visitors ────────

interface UseSecurityVisitorsRealtimeOptions {
  societyId: string | null | undefined;
  onInsert: (row: DbVisitor) => void;
  onUpdate?: (row: DbVisitor) => void;
}

export function useSecurityVisitorsRealtime({
  societyId,
  onInsert,
  onUpdate,
}: UseSecurityVisitorsRealtimeOptions) {
  useEffect(() => {
    if (!societyId) return;

    const channelName = `visitors:society:${societyId}`;

    let channel = supabase
      .channel(channelName)
      .on<DbVisitor>(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'visitors',
          filter: `society_id=eq.${societyId}`,
        },
        (payload) => {
          onInsert(payload.new);
        },
      );

    if (onUpdate) {
      channel = channel.on<DbVisitor>(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'visitors',
          filter: `society_id=eq.${societyId}`,
        },
        (payload) => {
          onUpdate(payload.new);
        },
      );
    }

    channel.subscribe((status) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.warn(`[SecurityVisitorsRealtime] channel ${channelName} status:`, status);
      }
    });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [societyId, onInsert, onUpdate]);
}
