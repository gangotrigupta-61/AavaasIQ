import Link from 'next/link';
import { ActivityFeed } from '@/components/dashboard/ActivityFeed';
import { AssistantInsightCard } from '@/components/dashboard/AssistantInsightCard';
import ComplaintsList from '@/components/resident/ComplaintsList';
import { ResidentWelcomeHeader } from '@/components/resident/VerificationBanner';
import { Complaint, ActivityItem, Notice } from '@/lib/types';

import {
  IndianRupee,
  AlertCircle,
  Plus,
  Briefcase,
  Bell,
  CreditCard,
  ShieldAlert,
  ChevronRight,
  Users,
  Calendar,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getInitials } from '@/lib/utils';

/**
 * Fetches the logged-in resident's profile and society membership from Supabase.
 */
async function getResidentData() {
  try {
    const supabase = await createClient();

    // Get the authenticated user from the verified JWT
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    // Fetch profile
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, full_name, phone, role')
      .eq('id', user.id)
      .single();

    if (!profile) return null;

    // Fetch membership + society name in one join (active first, fallback to latest)
    const { data: activeMem } = await supabase
      .from('society_memberships')
      .select('flat_number, block, status, verified_at, societies(name)')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .maybeSingle();

    let membership = activeMem;
    if (!membership) {
      const { data: anyMem } = await supabase
        .from('society_memberships')
        .select('flat_number, block, status, verified_at, societies(name)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      membership = anyMem;
    }

    // Fetch active complaints count
    let activeComplaintsCount: number | null = null;
    let recentComplaints: Complaint[] | null = null;
    try {
      const { count } = await supabase
        .from('complaints')
        .select('id', { count: 'exact', head: true })
        .eq('resident_id', user.id)
        .in('status', ['open', 'in_progress']);
      activeComplaintsCount = count ?? 0;

      const { data: dbComplaints } = await supabase
        .from('complaints')
        .select('*')
        .eq('resident_id', user.id)
        .order('created_at', { ascending: false })
        .limit(3);

      if (dbComplaints) {
        recentComplaints = dbComplaints.map((c: { id: string; title: string; category: string; status: string; priority: string; resident_id: string; created_at: string; updated_at: string }) => ({
          id: c.id,
          title: c.title,
          description: '',
          category: c.category,
          status: (c.status as 'open' | 'in_progress' | 'resolved') || 'open',
          priority: (c.priority as 'low' | 'medium' | 'high') || 'medium',
          residentId: c.resident_id,
          residentName: profile.full_name || 'Resident',
          flat: membership ? (membership.block ? `Flat ${membership.block}-${membership.flat_number}` : `Flat ${membership.flat_number}`) : 'Flat',
          createdAt: c.created_at,
          updatedAt: c.updated_at,
        }));
      }
    } catch {}

    // Fetch pending maintenance bill
    let pendingMaintenance: { amount: number; dueDate: string; title: string } | null = null;
    try {
      const { data: dbMaint } = await supabase
        .from('maintenance_records')
        .select('amount, due_date, title')
        .eq('resident_id', user.id)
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
    } catch {}

    // Build real activity items
    const activityItems: ActivityItem[] = [];
    if (recentComplaints && recentComplaints.length > 0) {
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

    try {
      const { data: dbDeliveries } = await supabase
        .from('deliveries')
        .select('*')
        .eq('resident_id', user.id)
        .order('created_at', { ascending: false })
        .limit(2);

      if (dbDeliveries) {
        dbDeliveries.forEach((d: { id: string; courier_name: string; status: string; created_at: string }) => {
          activityItems.push({
            id: `act-d-${d.id}`,
            type: 'delivery',
            title: `Package from ${d.courier_name || 'Courier'}`,
            description: `Status: ${d.status === 'collected' ? 'Collected' : 'Awaiting Collection'}`,
            time: new Date(d.created_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
          });
        });
      }
    } catch {}

    try {
      const { data: dbVisitors } = await supabase
        .from('visitors')
        .select('*')
        .eq('resident_id', user.id)
        .order('created_at', { ascending: false })
        .limit(2);

      if (dbVisitors) {
        dbVisitors.forEach((v: { id: string; visitor_name: string; purpose: string | null; status: string; created_at: string }) => {
          activityItems.push({
            id: `act-v-${v.id}`,
            type: 'visitor',
            title: `Visitor: ${v.visitor_name}`,
            description: `Purpose: ${v.purpose || 'Guest'} · Status: ${v.status}`,
            time: new Date(v.created_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
          });
        });
      }
    } catch {}

    // Fetch recent notices for dashboard panel
    let recentNotices: Notice[] = [];
    try {
      const { data: dbNotices } = await supabase
        .from('notices')
        .select('id, title, content, category, priority, published_at, published_by')
        .order('published_at', { ascending: false })
        .limit(3);

      if (dbNotices) {
        recentNotices = dbNotices.map((n: { id: string; title: string; content: string; category: string; priority: string; published_at: string; published_by: string }) => ({
          id: n.id,
          title: n.title,
          content: n.content,
          category: (n.category as Notice['category']) || 'general',
          priority: (n.priority as Notice['priority']) || 'normal',
          publishedAt: n.published_at,
          publishedBy: n.published_by,
        }));
      }
    } catch {}

    // Fetch today's visitor count
    let todayVisitorCount = 0;
    let expectedVisitorCount = 0;
    try {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 59, 999);

      const { data: todayVisitors } = await supabase
        .from('visitors')
        .select('id, status')
        .eq('resident_id', user.id)
        .gte('created_at', todayStart.toISOString())
        .lte('created_at', todayEnd.toISOString());

      if (todayVisitors) {
        todayVisitorCount = todayVisitors.length;
        expectedVisitorCount = todayVisitors.filter((v: { status: string }) => v.status === 'expected').length;
      }
    } catch {}

    // Fetch upcoming events count
    let upcomingEventsCount = 0;
    let nextEventLabel = 'No upcoming';
    try {
      const now = new Date().toISOString();
      const { data: upcomingEvents } = await supabase
        .from('events')
        .select('id, date')
        .gte('date', now.split('T')[0])
        .order('date', { ascending: true })
        .limit(5);

      if (upcomingEvents) {
        upcomingEventsCount = upcomingEvents.length;
        if (upcomingEvents.length > 0) {
          const nextDate = new Date(upcomingEvents[0].date);
          const tomorrow = new Date();
          tomorrow.setDate(tomorrow.getDate() + 1);
          const isTomorrow = nextDate.toDateString() === tomorrow.toDateString();
          nextEventLabel = isTomorrow ? 'Tomorrow' : nextDate.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
        }
      }
    } catch {}

    return {
      userId:      user.id,
      fullName:    profile.full_name,
      flatDisplay: membership
        ? (membership.block ? `Flat ${membership.block}-${membership.flat_number}` : `Flat ${membership.flat_number}`)
        : null,
      societyName: membership
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ? (membership.societies as any)?.name ?? null
        : null,
      activeComplaintsCount,
      recentComplaints: recentComplaints ?? [],
      pendingMaintenance,
      activityItems,
      recentNotices,
      todayVisitorCount,
      expectedVisitorCount,
      upcomingEventsCount,
      nextEventLabel,
      hasRealData: true,
      verificationStatus:
        membership?.verified_at ? ('verified' as const) :
        (membership?.status === 'active' || membership?.status === 'pending') ? ('pending' as const) :
        null,
    };
  } catch {
    return null;
  }
}


export default async function ResidentDashboardPage() {
  const residentData = await getResidentData();

  const firstName   = residentData?.fullName?.split(' ')[0] ?? 'Resident';
  const fullName    = residentData?.fullName ?? 'Resident';

  const complaints = residentData?.recentComplaints ?? [];

  const maintDueValue = residentData?.pendingMaintenance
    ? `₹${residentData.pendingMaintenance.amount.toLocaleString('en-IN')}`
    : '₹0';
  const maintDueSub = residentData?.pendingMaintenance
    ? `Due ${residentData.pendingMaintenance.dueDate}`
    : 'All dues cleared';

  const activeComplaintsVal = residentData?.activeComplaintsCount ?? 0;
  const activeComplaintsSub = activeComplaintsVal === 1 ? '1 active ticket' : `${activeComplaintsVal} active tickets`;

  const todayVisitors = residentData?.todayVisitorCount ?? 0;
  const expectedVisitors = residentData?.expectedVisitorCount ?? 0;
  const upcomingEvents = residentData?.upcomingEventsCount ?? 0;
  const nextEventLabel = residentData?.nextEventLabel ?? 'No upcoming';

  // Action needed items
  const actionItems: Array<{ icon: React.ComponentType<{ className?: string }>; label: string; detail: string; href: string; actionLabel: string; variant: 'warning' | 'error' | 'info' }> = [];
  if (residentData?.pendingMaintenance) {
    actionItems.push({
      icon: IndianRupee,
      label: 'Maintenance Due',
      detail: `₹${residentData.pendingMaintenance.amount.toLocaleString('en-IN')} – Due on ${residentData.pendingMaintenance.dueDate}`,
      href: '/resident/maintenance',
      actionLabel: 'Pay Now',
      variant: 'warning',
    });
  }
  if ((residentData?.activeComplaintsCount ?? 0) > 0) {
    actionItems.push({
      icon: AlertCircle,
      label: 'Active Complaints',
      detail: `${residentData!.activeComplaintsCount} open complaint${(residentData?.activeComplaintsCount ?? 0) > 1 ? 's' : ''} in progress`,
      href: '/resident/complaints',
      actionLabel: 'View',
      variant: 'error',
    });
  }

  // Determine greeting
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
  const greetingEmoji = hour < 12 ? '☀️' : hour < 17 ? '👋' : '🌙';

  const initials = getInitials(fullName);

  return (
    <div className="space-y-4 max-w-7xl">

      {/* ── Welcome Section & Realtime Verification ─────────────────── */}
      {residentData?.userId ? (
        <ResidentWelcomeHeader
          userId={residentData.userId}
          initialStatus={residentData.verificationStatus ?? undefined}
          firstName={firstName}
          greeting={greeting}
          greetingEmoji={greetingEmoji}
          initials={initials}
        />
      ) : (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary-600 flex items-center justify-center shrink-0 shadow-sm">
            <span className="text-white text-sm font-bold">{initials}</span>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100 leading-tight">
              {greeting}, {firstName} {greetingEmoji}
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Here&apos;s what&apos;s happening in your society today
            </p>
          </div>
        </div>
      )}


      {/* ── Action Needed + Quick Actions ────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">

        {/* Action Needed */}
        <div className="lg:col-span-3 bg-red-50 dark:bg-red-950/20 rounded-xl border border-red-100 dark:border-red-900/40 p-4">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-red-100 dark:bg-red-900/50 flex items-center justify-center shrink-0">
                <AlertCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <p className="text-sm font-semibold text-red-700 dark:text-red-300">Action Needed</p>
                {actionItems.length > 0 ? (
                  <p className="text-xs text-red-500 dark:text-red-400">
                    You have {actionItems.length} important item{actionItems.length > 1 ? 's' : ''} that need your attention
                  </p>
                ) : (
                  <p className="text-xs text-green-600 dark:text-green-400">You&apos;re all caught up! No pending actions.</p>
                )}
              </div>
            </div>
            <Link
              href="/resident/maintenance"
              className="text-xs font-medium text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-200 transition-colors whitespace-nowrap shrink-0"
            >
              View All →
            </Link>
          </div>

          {actionItems.length > 0 ? (
            <div className="space-y-2">
              {actionItems.map((item, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between bg-white dark:bg-[#131924]/60 rounded-lg px-3 py-2.5 border border-red-100 dark:border-red-900/30"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      item.variant === 'warning' ? 'bg-amber-100 dark:bg-amber-950/60' :
                      item.variant === 'error' ? 'bg-red-100 dark:bg-red-950/60' :
                      'bg-blue-100 dark:bg-blue-950/60'
                    }`}>
                      <item.icon className={`w-3.5 h-3.5 ${
                        item.variant === 'warning' ? 'text-amber-600 dark:text-amber-400' :
                        item.variant === 'error' ? 'text-red-600 dark:text-red-400' :
                        'text-blue-600 dark:text-blue-400'
                      }`} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 leading-tight">{item.label}</p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">{item.detail}</p>
                    </div>
                  </div>
                  <Link
                    href={item.href}
                    className={`ml-3 shrink-0 inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                      item.variant === 'warning'
                        ? 'bg-primary-600 hover:bg-primary-700 text-white'
                        : 'bg-primary-600 hover:bg-primary-700 text-white'
                    }`}
                  >
                    {item.actionLabel}
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center justify-center py-4">
              <div className="text-center">
                <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-950/60 flex items-center justify-center mx-auto mb-1.5">
                  <span className="text-green-600 dark:text-green-400 text-base">✓</span>
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">No pending actions right now</p>
              </div>
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div className="lg:col-span-2 bg-green-50 dark:bg-green-950/20 rounded-xl border border-green-100 dark:border-green-900/40 p-4">
          <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 mb-0.5">Quick Actions</p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-3">Get things done, faster</p>
          <div className="grid grid-cols-3 gap-2">
            <Link
              href="/resident/visitors"
              id="quick-action-add-visitor"
              className="flex flex-col items-center gap-1.5 p-2.5 rounded-lg bg-white dark:bg-[#131924]/60 border border-green-100 dark:border-green-900/30 text-neutral-700 dark:text-neutral-300 hover:border-primary-300 dark:hover:border-primary-700 hover:shadow-sm transition-all text-center"
            >
              <Plus className="w-4 h-4 text-primary-600 dark:text-primary-400" />
              <span className="text-[11px] font-medium leading-tight">Add Visitor</span>
            </Link>
            <Link
              href="/resident/complaints"
              id="quick-action-raise-complaint"
              className="flex flex-col items-center gap-1.5 p-2.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white transition-all text-center shadow-sm"
            >
              <AlertCircle className="w-4 h-4" />
              <span className="text-[11px] font-medium leading-tight">Raise Complaint</span>
            </Link>
            <Link
              href="/resident/maintenance"
              id="quick-action-pay-maintenance"
              className="flex flex-col items-center gap-1.5 p-2.5 rounded-lg bg-white dark:bg-[#131924]/60 border border-green-100 dark:border-green-900/30 text-neutral-700 dark:text-neutral-300 hover:border-primary-300 dark:hover:border-primary-700 hover:shadow-sm transition-all text-center"
            >
              <CreditCard className="w-4 h-4 text-primary-600 dark:text-primary-400" />
              <span className="text-[11px] font-medium leading-tight">Pay Maintenance</span>
            </Link>
            <Link
              href="/resident/services"
              id="quick-action-book-service"
              className="flex flex-col items-center gap-1.5 p-2.5 rounded-lg bg-white dark:bg-[#131924]/60 border border-green-100 dark:border-green-900/30 text-neutral-700 dark:text-neutral-300 hover:border-primary-300 dark:hover:border-primary-700 hover:shadow-sm transition-all text-center"
            >
              <Briefcase className="w-4 h-4 text-primary-600 dark:text-primary-400" />
              <span className="text-[11px] font-medium leading-tight">Book Service</span>
            </Link>
            <Link
              href="/resident/notices"
              id="quick-action-view-notices"
              className="flex flex-col items-center gap-1.5 p-2.5 rounded-lg bg-white dark:bg-[#131924]/60 border border-green-100 dark:border-green-900/30 text-neutral-700 dark:text-neutral-300 hover:border-primary-300 dark:hover:border-primary-700 hover:shadow-sm transition-all text-center"
            >
              <Bell className="w-4 h-4 text-primary-600 dark:text-primary-400" />
              <span className="text-[11px] font-medium leading-tight">View Notices</span>
            </Link>
            <Link
              href="/resident/emergency"
              id="quick-action-emergency"
              className="flex flex-col items-center gap-1.5 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/60 hover:shadow-sm transition-all text-center"
            >
              <ShieldAlert className="w-4 h-4" />
              <span className="text-[11px] font-medium leading-tight">Emergency</span>
            </Link>
          </div>
        </div>
      </div>

      {/* ── Summary Stat Cards ───────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Maintenance Due */}
        <Link
          href="/resident/maintenance"
          className="group bg-white dark:bg-[#131924] rounded-xl border border-neutral-200 dark:border-[#222b3d] p-4 hover:border-amber-300 dark:hover:border-amber-700 hover:shadow-sm transition-all"
        >
          <div className="flex items-start justify-between mb-2">
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">Maintenance Due</p>
            <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/60 flex items-center justify-center shrink-0">
              <IndianRupee className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            </div>
          </div>
          <p className="text-xl font-bold text-amber-600 dark:text-amber-400">{maintDueValue}</p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{maintDueSub}</p>
        </Link>

        {/* Active Complaints */}
        <Link
          href="/resident/complaints"
          className="group bg-white dark:bg-[#131924] rounded-xl border border-neutral-200 dark:border-[#222b3d] p-4 hover:border-red-300 dark:hover:border-red-700 hover:shadow-sm transition-all"
        >
          <div className="flex items-start justify-between mb-2">
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">Active Complaints</p>
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${activeComplaintsVal > 0 ? 'bg-red-50 dark:bg-red-950/60' : 'bg-primary-50 dark:bg-primary-950/60'}`}>
              <AlertCircle className={`w-3.5 h-3.5 ${activeComplaintsVal > 0 ? 'text-red-600 dark:text-red-400' : 'text-primary-600 dark:text-primary-400'}`} />
            </div>
          </div>
          <p className={`text-xl font-bold ${activeComplaintsVal > 0 ? 'text-red-600 dark:text-red-400' : 'text-neutral-900 dark:text-neutral-100'}`}>{activeComplaintsVal}</p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{activeComplaintsSub}</p>
        </Link>

        {/* Today's Visitors */}
        <Link
          href="/resident/visitors"
          className="group bg-white dark:bg-[#131924] rounded-xl border border-neutral-200 dark:border-[#222b3d] p-4 hover:border-primary-300 dark:hover:border-primary-700 hover:shadow-sm transition-all"
        >
          <div className="flex items-start justify-between mb-2">
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">Today&apos;s Visitors</p>
            <div className="w-7 h-7 rounded-lg bg-primary-50 dark:bg-primary-950/60 flex items-center justify-center shrink-0">
              <Users className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400" />
            </div>
          </div>
          <p className="text-xl font-bold text-neutral-900 dark:text-neutral-100">{todayVisitors}</p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{expectedVisitors > 0 ? `${expectedVisitors} expected` : 'No visitors expected'}</p>
        </Link>

        {/* Upcoming Events */}
        <Link
          href="/resident/notices"
          className="group bg-white dark:bg-[#131924] rounded-xl border border-neutral-200 dark:border-[#222b3d] p-4 hover:border-green-300 dark:hover:border-green-700 hover:shadow-sm transition-all"
        >
          <div className="flex items-start justify-between mb-2">
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">Upcoming Events</p>
            <div className="w-7 h-7 rounded-lg bg-green-50 dark:bg-green-950/60 flex items-center justify-center shrink-0">
              <Calendar className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
            </div>
          </div>
          <p className="text-xl font-bold text-neutral-900 dark:text-neutral-100">{upcomingEvents}</p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{nextEventLabel}</p>
        </Link>
      </div>


      {/* ── Lower Content Area ──────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4">

        {/* Left: Today's Activity */}
        <div className="bg-white dark:bg-[#131924] rounded-xl border border-neutral-200 dark:border-[#222b3d] p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">Today&apos;s Activity</h3>
            <Link
              href="/resident/visitors"
              className="text-xs font-medium text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 flex items-center gap-0.5 transition-colors"
            >
              View all <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="flex-1">
            <ActivityFeed items={residentData?.activityItems ?? []} />
          </div>
          {(residentData?.activityItems ?? []).length === 0 && complaints.length > 0 && (
            <div className="mt-3 pt-3 border-t border-neutral-100 dark:border-neutral-800">
              <p className="text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-2">Recent Complaints</p>
              <ComplaintsList complaints={complaints.slice(0, 2)} showViewAll={false} />
            </div>
          )}
        </div>

      </div>

      {/* Floating AavaasIQ Bot — fixed bottom-right */}
      <AssistantInsightCard
        role="resident"
        title="AavaasIQ Assistant"
        insights={[
          (residentData?.activeComplaintsCount ?? 0) > 0
            ? `You have ${residentData!.activeComplaintsCount} open complaint${(residentData?.activeComplaintsCount ?? 0) > 1 ? 's' : ''} in progress.`
            : 'All your complaints are resolved. Raise a new one if needed.',
          residentData?.pendingMaintenance
            ? `Your maintenance bill of ₹${residentData.pendingMaintenance.amount.toLocaleString('en-IN')} is due on ${residentData.pendingMaintenance.dueDate}.`
            : 'No pending maintenance dues. You are all clear for this cycle.',
          'Need a plumber, electrician, or cleaner? Book verified service pros from Home Services.',
        ]}
        actionLabel="Ask AavaasIQ"
      />
    </div>
  );
}
