import { supabase } from '@/lib/supabase/client';
import type { CommunityEvent } from '@/lib/types';

interface JoinedEventRow {
  id: string;
  society_id: string;
  title: string;
  description: string | null;
  event_date: string;
  start_time: string | null;
  location: string | null;
  profiles?: { full_name: string | null } | null;
  event_rsvps?: { id: string; resident_id: string; status: string }[];
}

export async function fetchSocietyEvents(
  societyId: string,
  userId: string
): Promise<{ data?: CommunityEvent[]; error?: string }> {
  try {
    const now = new Date();
    const cutoffDate = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const { data, error } = await supabase
      .from('events')
      .select(`
        *,
        profiles:created_by (full_name),
        event_rsvps (id, resident_id, status)
      `)
      .eq('society_id', societyId)
      .gte('event_date', cutoffDate)
      .order('event_date', { ascending: true });

    if (error) return { error: error.message };

    const events: CommunityEvent[] = ((data as unknown as JoinedEventRow[]) || []).map((row) => {
      const rsvps = row.event_rsvps || [];
      const goingRsvps = rsvps.filter((r) => r.status === 'going');
      const isUserRsvpd = rsvps.some((r) => r.resident_id === userId && r.status === 'going');

      let category: CommunityEvent['category'] = 'festival';
      const catLower = (row.description || '').toLowerCase();
      if (catLower.includes('meeting') || catLower.includes('agm')) category = 'meeting';
      else if (catLower.includes('sports') || catLower.includes('yoga')) category = 'sports';
      else if (catLower.includes('cultural') || catLower.includes('drawing')) category = 'cultural';
      else if (catLower.includes('maintenance')) category = 'maintenance';

      return {
        id: row.id,
        societyId: row.society_id,
        title: row.title,
        description: row.description || '',
        date: row.event_date,
        time: row.start_time ? row.start_time.slice(0, 5) : '10:00 AM',
        venue: row.location || 'Clubhouse',
        organiser: row.profiles?.full_name || 'Management Committee',
        category,
        rsvpCount: goingRsvps.length,
        isUserRsvpd,
      };
    });

    return { data: events };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch events.';
    return { error: message };
  }
}

export async function rsvpToEvent(
  eventId: string,
  userId: string
): Promise<{ success?: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from('event_rsvps')
      .upsert(
        {
          event_id: eventId,
          resident_id: userId,
          status: 'going',
        },
        { onConflict: 'event_id,resident_id' }
      );

    if (error) return { error: error.message };
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save RSVP.';
    return { error: message };
  }
}

export async function cancelEventRsvp(
  eventId: string,
  userId: string
): Promise<{ success?: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from('event_rsvps')
      .delete()
      .eq('event_id', eventId)
      .eq('resident_id', userId);

    if (error) return { error: error.message };
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to cancel RSVP.';
    return { error: message };
  }
}
