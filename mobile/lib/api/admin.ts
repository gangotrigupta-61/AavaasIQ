import { supabase } from '@/lib/supabase/client';
import type { Resident, Complaint, ServiceProvider } from '@/lib/types';
import type { DbServiceProvider, DbComplaint } from '@/lib/supabase/types';

export interface MobileAdminDashboardData {
  societyId: string;
  totalResidents: number;
  activeResidents: number;
  openComplaints: number;
  highPriorityComplaints: number;
  maintenancePaidAmount: number;
  maintenanceTotalAmount: number;
  maintenanceCollectionRate: number;
  todayVisitorsCount: number;
  insideVisitorsCount: number;
  recentComplaints: Complaint[];
}

export interface MobileAdminAnalyticsData {
  totalResidents: number;
  activeResidents: number;
  openComplaints: number;
  resolvedComplaints: number;
  resolutionRate: number;
  collectionRate: number;
  todayVisitors: number;
  categoryBreakdown: Array<{ category: string; count: number }>;
  societyAtGlance: Array<{ label: string; value: string }>;
}

// ─── 1. Admin Dashboard Stats ─────────────────────────────────────────────────

export async function fetchAdminDashboardStats(
  societyId: string
): Promise<{ data?: MobileAdminDashboardData; error?: string }> {
  try {
    // 1. Members
    const { data: members, error: memErr } = await supabase
      .from('society_memberships')
      .select('id, status')
      .eq('society_id', societyId);

    if (memErr) return { error: memErr.message };

    const totalResidents = members?.length ?? 0;
    const activeResidents = members?.filter((m) => m.status === 'active').length ?? 0;

    // 2. Complaints
    const { data: complaintsData, error: compErr } = await supabase
      .from('complaints')
      .select('*, profiles!resident_id(full_name)')
      .eq('society_id', societyId)
      .order('created_at', { ascending: false });

    if (compErr) return { error: compErr.message };

    interface JoinedComplaint extends DbComplaint {
      profiles?: { full_name: string | null } | null;
    }

    const allComplaints = (complaintsData as unknown as JoinedComplaint[]) || [];
    const openComplaints = allComplaints.filter((c) =>
      ['open', 'in_progress'].includes(c.status)
    ).length;
    const highPriorityComplaints = allComplaints.filter(
      (c) => ['open', 'in_progress'].includes(c.status) && ['high', 'urgent'].includes(c.priority)
    ).length;

    const recentComplaints: Complaint[] = allComplaints.slice(0, 5).map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description ?? '',
      category: c.category,
      status: c.status,
      priority: c.priority,
      residentId: c.resident_id,
      residentName: c.profiles?.full_name ?? 'Resident',
      flat: '',
      societyId: c.society_id,
      assignedTo: c.assigned_to,
      createdAt: c.created_at,
      updatedAt: c.updated_at,
      resolvedAt: c.resolved_at,
    }));

    // 3. Maintenance
    const { data: maintenanceData } = await supabase
      .from('maintenance_records')
      .select('amount, status')
      .eq('society_id', societyId);

    let totalBilled = 0;
    let totalPaid = 0;
    (maintenanceData || []).forEach((m) => {
      const amt = Number(m.amount) || 0;
      totalBilled += amt;
      if (m.status === 'paid') totalPaid += amt;
    });

    const maintenanceCollectionRate =
      totalBilled > 0 ? Math.round((totalPaid / totalBilled) * 100) : 0;

    // 4. Visitors
    const todayStr = new Date().toISOString().split('T')[0];
    const { data: visitorsData } = await supabase
      .from('visitors')
      .select('id, visit_date, status, created_at')
      .eq('society_id', societyId);

    const allVisitors = visitorsData || [];
    const todayVisitors = allVisitors.filter((v) => {
      if (v.visit_date === todayStr) return true;
      const cd = new Date(v.created_at).toISOString().split('T')[0];
      return cd === todayStr;
    });
    const insideVisitorsCount = todayVisitors.filter((v) => v.status === 'inside').length;

    return {
      data: {
        societyId,
        totalResidents,
        activeResidents,
        openComplaints,
        highPriorityComplaints,
        maintenancePaidAmount: totalPaid,
        maintenanceTotalAmount: totalBilled,
        maintenanceCollectionRate,
        todayVisitorsCount: todayVisitors.length,
        insideVisitorsCount,
        recentComplaints,
      },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch admin stats.';
    return { error: message };
  }
}

// ─── 2. Admin Residents Directory ─────────────────────────────────────────────

interface ProfileRow {
  id: string;
  full_name: string | null;
  phone: string | null;
  role?: string | null;
}

interface MembershipDbRow {
  id: string;
  user_id: string;
  society_id: string;
  flat_number: string | null;
  block: string | null;
  status: string;
  created_at: string;
  agreement_path: string | null;
  verified_at: string | null;
  profiles: ProfileRow | null;
}

export async function fetchAdminResidents(
  societyId: string
): Promise<{ data?: Resident[]; error?: string }> {
  try {
    let memberRows: MembershipDbRow[] | null = null;
    const { data, error } = await supabase
      .from('society_memberships')
      .select('*, profiles:profiles!society_memberships_user_id_fkey(id, full_name, phone, role)')
      .eq('society_id', societyId)
      .order('created_at', { ascending: false });

    if (error) {
      // Fallback query without foreign key alias
      const fallbackRes = await supabase
        .from('society_memberships')
        .select('*, profiles:profiles!user_id(id, full_name, phone, role)')
        .eq('society_id', societyId)
        .order('created_at', { ascending: false });

      if (!fallbackRes.error && fallbackRes.data) {
        memberRows = fallbackRes.data as unknown as MembershipDbRow[];
      } else {
        const { data: rawMembers, error: rawMemErr } = await supabase
          .from('society_memberships')
          .select('*')
          .eq('society_id', societyId)
          .order('created_at', { ascending: false });

        if (rawMemErr) return { error: rawMemErr.message };

        const userIds = Array.from(
          new Set((rawMembers || []).map((m: { user_id: string }) => m.user_id).filter(Boolean))
        ) as string[];

        const { data: profileRows } = await supabase
          .from('profiles')
          .select('id, full_name, phone, role')
          .in('id', userIds);

        const profileMap = new Map((profileRows || []).map((p: ProfileRow) => [p.id, p]));
        memberRows = (rawMembers || []).map((m: { user_id: string }) => ({
          ...m,
          profiles: profileMap.get(m.user_id) || null,
        })) as unknown as MembershipDbRow[];
      }
    } else {
      memberRows = data as unknown as MembershipDbRow[];
    }

    const residentRows = (memberRows || []).filter((m: MembershipDbRow) => {
      const role = m.profiles?.role;
      return role === 'resident' || (!role && m.flat_number);
    });

    const residents: Resident[] = residentRows.map((m: MembershipDbRow) => {
      const isVerified = Boolean(m.verified_at);
      const verificationStatus: 'pending' | 'verified' | 'unverified' = isVerified
        ? 'verified'
        : m.status === 'inactive'
        ? 'unverified'
        : 'pending';

      return {
        id: m.profiles?.id || m.user_id || m.id,
        membershipId: m.id,
        name: m.profiles?.full_name || 'Resident',
        flat: m.flat_number ? (m.block ? `${m.block}-${m.flat_number}` : m.flat_number) : 'N/A',
        block: m.block || 'A',
        mobile: m.profiles?.phone || 'N/A',
        email: '',
        joinedAt: m.created_at,
        status: m.status === 'active' ? 'active' : 'inactive',
        societyName: '',
        verificationStatus,
        agreementPath: m.agreement_path || `${m.user_id}/agreement.pdf`,
        verified_at: m.verified_at ?? null,
      };
    });

    return { data: residents };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch residents.';
    return { error: message };
  }
}

// ─── 3. Admin Service Providers ───────────────────────────────────────────────

export async function fetchAdminServiceProviders(
  societyId: string
): Promise<{ data?: ServiceProvider[]; error?: string }> {
  try {
    const { data, error } = await supabase
      .from('service_providers')
      .select('*')
      .eq('society_id', societyId)
      .order('name');

    if (error) return { error: error.message };

    const mapped: ServiceProvider[] = ((data as DbServiceProvider[]) || []).map((db) => ({
      id: db.id,
      societyId: db.society_id,
      userId: db.user_id ?? undefined,
      name: db.name,
      category: db.category,
      phone: db.phone ?? undefined,
      rating: db.rating ?? 5.0,
      reviewCount: db.review_count ?? 0,
      experience: db.experience ?? 'Experienced',
      startingPrice: db.starting_price ?? 0,
      verified: Boolean(db.verified),
      available: Boolean(db.available),
      bio: db.bio ?? '',
      address: db.address ?? undefined,
      latitude: db.latitude ?? undefined,
      longitude: db.longitude ?? undefined,
    }));

    return { data: mapped };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch providers.';
    return { error: message };
  }
}

export async function toggleAdminProviderAvailability(
  providerId: string,
  available: boolean
): Promise<{ success?: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from('service_providers')
      .update({ available })
      .eq('id', providerId);

    if (error) return { error: error.message };
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to toggle provider availability.';
    return { error: message };
  }
}

// ─── 4. Admin Analytics ───────────────────────────────────────────────────────

export async function fetchAdminAnalytics(
  societyId: string
): Promise<{ data?: MobileAdminAnalyticsData; error?: string }> {
  try {
    // 1. Members
    const { data: members } = await supabase
      .from('society_memberships')
      .select('id, status')
      .eq('society_id', societyId);

    const totalResidents = members?.length ?? 0;
    const activeResidents = members?.filter((m) => m.status === 'active').length ?? 0;

    // 2. Complaints
    const { data: complaintsData } = await supabase
      .from('complaints')
      .select('id, category, status')
      .eq('society_id', societyId);

    const allComplaints = complaintsData || [];
    const openComplaints = allComplaints.filter((c) =>
      ['open', 'in_progress'].includes(c.status)
    ).length;
    const resolvedComplaints = allComplaints.filter((c) =>
      ['resolved', 'closed'].includes(c.status)
    ).length;
    const resolutionRate =
      allComplaints.length > 0 ? Math.round((resolvedComplaints / allComplaints.length) * 100) : 100;

    const catCountMap: Record<string, number> = {};
    allComplaints.forEach((c) => {
      const rawCat = c.category ? c.category.charAt(0).toUpperCase() + c.category.slice(1) : 'Other';
      catCountMap[rawCat] = (catCountMap[rawCat] || 0) + 1;
    });

    const categoryBreakdown = Object.entries(catCountMap)
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);

    // 3. Maintenance
    const { data: maintenanceData } = await supabase
      .from('maintenance_records')
      .select('status')
      .eq('society_id', societyId);

    const allMaintenance = maintenanceData || [];
    const paidCount = allMaintenance.filter((m) => m.status === 'paid').length;
    const collectionRate =
      allMaintenance.length > 0 ? Math.round((paidCount / allMaintenance.length) * 100) : 0;

    // 4. Visitors
    const todayStr = new Date().toISOString().split('T')[0];
    const { data: visitorsData } = await supabase
      .from('visitors')
      .select('id, visit_date, created_at')
      .eq('society_id', societyId);

    const allVisitors = visitorsData || [];
    const todayVisitors = allVisitors.filter((v) => {
      if (v.visit_date === todayStr) return true;
      const cd = new Date(v.created_at).toISOString().split('T')[0];
      return cd === todayStr;
    }).length;

    const societyAtGlance = [
      { label: 'Total Registered Residents', value: `${totalResidents}` },
      { label: 'Active Resident Profiles', value: `${activeResidents}` },
      { label: 'Pending Complaints', value: `${openComplaints}` },
      { label: 'Resolved Complaints', value: `${resolvedComplaints}` },
      { label: 'Resolution Rate', value: `${resolutionRate}%` },
      { label: 'Maintenance Collection Rate', value: `${collectionRate}%` },
      { label: 'Visitors Logged Today', value: `${todayVisitors}` },
    ];

    return {
      data: {
        totalResidents,
        activeResidents,
        openComplaints,
        resolvedComplaints,
        resolutionRate,
        collectionRate,
        todayVisitors,
        categoryBreakdown,
        societyAtGlance,
      },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch analytics.';
    return { error: message };
  }
}
