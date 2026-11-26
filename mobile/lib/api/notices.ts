import { supabase } from '@/lib/supabase/client';
import type { Notice } from '@/lib/types';
import type { DbNotice } from '@/lib/supabase/types';

function mapDbNoticeToNotice(db: DbNotice, publisherName = 'Management Committee'): Notice {
  return {
    id: db.id,
    societyId: db.society_id,
    title: db.title,
    content: db.content,
    category: (db.category as Notice['category']) || 'general',
    priority: db.priority,
    publishedAt: db.published_at || db.created_at,
    publishedBy: publisherName,
  };
}

export async function fetchSocietyNotices(societyId?: string | null): Promise<{ data?: Notice[]; error?: string }> {
  try {
    let query = supabase
      .from('notices')
      .select(`
        *,
        profiles:published_by (full_name)
      `)
      .order('published_at', { ascending: false });

    if (societyId) {
      query = query.eq('society_id', societyId);
    }

    const { data, error } = await query;
    if (error) return { error: error.message };

    interface JoinedNoticeRow extends DbNotice {
      profiles?: { full_name: string | null } | null;
    }

    const notices = ((data as unknown as JoinedNoticeRow[]) || []).map((row) =>
      mapDbNoticeToNotice(row, row.profiles?.full_name || 'Management Committee')
    );

    return { data: notices };
  } catch (err: any) {
    return { error: err.message || 'Failed to fetch notices.' };
  }
}
