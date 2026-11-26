import { supabase } from '@/lib/supabase/client';
import type { ActivityItem, Notice, Complaint } from '@/lib/types';

export interface ResidentDashboardData {
  activeComplaintsCount: number;
  pendingMaintenance: { amount: number; dueDate: string; title: string } | null;
  todayVisitorCount: number;
  expectedVisitorCount: number;
  recentActivity: ActivityItem[];
  recentNotices: Notice[];
  recentComplaints: Complaint[];
}

export async function fetchResidentDashboardStats(
  userId: string,
  societyId?: string | null
): Promise<{ data?: ResidentDashboardData; error?: string }> {
  try {
    // 1. Complaints
    let activeComplaintsCount = 0;
    let recentComplaints: Complaint[] = [];

    const { count: compCount } = await supabase
      .from('complaints')
      .select('id', { count: 'exact', head: true })
      .eq('resident_id', userId)
      .in('status', ['open', 'in_progress']);
    activeComplaintsCount = compCount ?? 0;

    const { data: dbComplaints } = await supabase
      .from('complaints')
      .select('*')
      .eq('resident_id', userId)
      .order('created_at', { ascending: false })
      .limit(3);

    if (dbComplaints) {
      recentComplaints = dbComplaints.map((c: any) => ({
        id: c.id,
        title: c.title,
        description: c.description || '',
        category: c.category,
        status: c.status || 'open',
        priority: c.priority || 'medium',
        residentId: c.resident_id,
        residentName: 'Resident',
        flat: 'Flat',
        createdAt: c.created_at,
        updatedAt: c.updated_at,
      }));
    }

    // 2. Pending maintenance
    let pendingMaintenance: { amount: number; dueDate: string; title: string } | null = null;
    const { data: dbMaint } = await supabase
      .from('maintenance_records')
      .select('amount, due_date, title')
      .eq('resident_id', userId)
      .in('status', ['pending', 'overdue'])
      .order('due_date', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (dbMaint) {
      pendingMaintenance = {
        amount: Number(dbMaint.amount),
        dueDate: dbMaint.due_date || 'Due soon',
        title: dbMaint.title,
      };
    }

    // 3. Activity feed
    const activityItems: ActivityItem[] = [];

    if (recentComplaints.length > 0) {
      recentComplaints.slice(0, 2).forEach((c) => {
        activityItems.push({
          id: `act-c-${c.id}`,
          type: 'complaint',
          title: `Complaint: ${c.title}`,
          description: `Status: ${c.status} · Priority: ${c.priority}`,
          time: new Date(c.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
        });
      });
    }

    const { data: dbDeliveries } = await supabase
      .from('deliveries')
      .select('*')
      .eq('resident_id', userId)
      .order('created_at', { ascending: false })
      .limit(2);

    if (dbDeliveries) {
      dbDeliveries.forEach((d: any) => {
        activityItems.push({
          id: `act-d-${d.id}`,
          type: 'delivery',
          title: `Package from ${d.courier_name || 'Courier'}`,
          description: `Status: ${d.status === 'collected' ? 'Collected' : 'Awaiting Collection'}`,
          time: new Date(d.created_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
        });
      });
    }

    const { data: dbVisitors } = await supabase
      .from('visitors')
      .select('*')
      .eq('resident_id', userId)
      .order('created_at', { ascending: false })
      .limit(2);

    if (dbVisitors) {
      dbVisitors.forEach((v: any) => {
        activityItems.push({
          id: `act-v-${v.id}`,
          type: 'visitor',
          title: `Visitor: ${v.visitor_name}`,
          description: `Purpose: ${v.purpose || 'Guest'} · Status: ${v.status}`,
          time: new Date(v.created_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
        });
      });
    }

    // 4. Visitors today
    let todayVisitorCount = 0;
    let expectedVisitorCount = 0;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const { data: todayVisitors } = await supabase
      .from('visitors')
      .select('id, status')
      .eq('resident_id', userId)
      .gte('created_at', todayStart.toISOString())
      .lte('created_at', todayEnd.toISOString());

    if (todayVisitors) {
      todayVisitorCount = todayVisitors.length;
      expectedVisitorCount = todayVisitors.filter((v: any) => v.status === 'expected').length;
    }

    // 5. Notices
    let recentNotices: Notice[] = [];
    let noticeQuery = supabase
      .from('notices')
      .select('id, title, content, category, priority, published_at, published_by')
      .order('published_at', { ascending: false })
      .limit(3);

    if (societyId) {
      noticeQuery = noticeQuery.eq('society_id', societyId);
    }

    const { data: dbNotices } = await noticeQuery;
    if (dbNotices) {
      recentNotices = dbNotices.map((n: any) => ({
        id: n.id,
        title: n.title,
        content: n.content,
        category: n.category || 'general',
        priority: n.priority || 'normal',
        publishedAt: n.published_at,
        publishedBy: 'Management Committee',
      }));
    }

    return {
      data: {
        activeComplaintsCount,
        pendingMaintenance,
        todayVisitorCount,
        expectedVisitorCount,
        recentActivity: activityItems,
        recentNotices,
        recentComplaints,
      },
    };
  } catch (err: any) {
    return { error: err.message || 'Failed to fetch dashboard data.' };
  }
}
