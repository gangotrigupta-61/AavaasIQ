'use client';

import { useState, useEffect, useCallback } from 'react';
import { Visitor } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Avatar } from '@/components/ui/Avatar';
import { useToast } from '@/components/ui/Toast';
import { getSecurityVisitors, updateVisitorStatus, createSecurityVisitor } from '@/app/actions/visitors';
import { useSecurityVisitorsRealtime } from '@/lib/realtime/useVisitorsRealtime';
import {
  Search, Phone, Clock, CheckCircle2, LogOut, Package,
  Wrench, Car, Users, UserCheck, Filter, Home, Plus,
} from 'lucide-react';

const purposeIcon: Record<Visitor['purpose'], React.ReactNode> = {
  guest:    <Users className="w-3.5 h-3.5" />,
  delivery: <Package className="w-3.5 h-3.5" />,
  service:  <Wrench className="w-3.5 h-3.5" />,
  cab:      <Car className="w-3.5 h-3.5" />,
  other:    <UserCheck className="w-3.5 h-3.5" />,
};

const statusConfig: Record<Visitor['status'], { label: string; variant: 'info' | 'warning' | 'success' | 'neutral' | 'error'; next?: Visitor['status']; nextLabel?: string }> = {
  expected: { label: 'Expected', variant: 'info',    next: 'approved', nextLabel: 'Approve Entry' },
  approved: { label: 'Approved', variant: 'warning', next: 'inside',   nextLabel: 'Mark Inside' },
  inside:   { label: 'Inside',   variant: 'success', next: 'exited',   nextLabel: 'Mark Exited' },
  exited:   { label: 'Exited',   variant: 'neutral' },
  rejected: { label: 'Rejected', variant: 'error' },
};

type FilterStatus = 'all' | Visitor['status'];

type VisitorFormState = {
  name: string;
  flatNo: string;
  block: string;
  residentName: string;
  purpose: string;
  phone: string;
  date: string;
  time: string;
};

const defaultVisitorForm: VisitorFormState = {
  name: '',
  flatNo: '',
  block: '',
  residentName: '',
  purpose: 'guest',
  phone: '',
  date: '',
  time: '',
};

export default function SecurityVisitorsPage() {
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [societyId, setSocietyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<VisitorFormState>(defaultVisitorForm);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { showToast } = useToast();

  const refreshVisitors = useCallback(async () => {
    const res = await getSecurityVisitors();
    if (!res.error) {
      setVisitors(res.visitors || []);
      if (res.societyId) setSocietyId(res.societyId);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      const res = await getSecurityVisitors();
      if (!mounted) return;
      if (res.error) {
        showToast(res.error, 'error');
        setVisitors([]);
      } else {
        setVisitors(res.visitors || []);
        if (res.societyId) setSocietyId(res.societyId);
      }
      setLoading(false);
    }
    load();
    return () => { mounted = false; };
  }, [showToast]);

  // Realtime subscription for resident visitor pre-registrations (INSERT)
  useSecurityVisitorsRealtime({
    societyId,
    onInsert: (row) => {
      showToast(`New visitor registered: ${row.visitor_name}`, 'info');
      refreshVisitors();
    },
  });

  async function advance(id: string, next: Visitor['status']) {
    const res = await updateVisitorStatus(id, next);
    if (res.error) {
      showToast(res.error, 'error');
      return;
    }

    setVisitors((prev) =>
      prev.map((v) => (v.id === id ? { ...v, status: next } : v))
    );
    showToast(`Visitor status updated to ${next}`, 'success');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);

    const res = await createSecurityVisitor({
      name: form.name,
      flatNo: form.flatNo,
      block: form.block,
      residentName: form.residentName,
      purpose: form.purpose,
      phone: form.phone,
      date: form.date,
      time: form.time,
    });

    setSubmitting(false);

    if (res.error) {
      showToast(res.error, 'error');
      return;
    }

    if (res.visitor) {
      setVisitors((prev) => [res.visitor!, ...prev]);
      setSubmitted(true);
      showToast('Visitor registered successfully!', 'success');
      setTimeout(() => {
        setSubmitted(false);
        setShowForm(false);
        setForm(defaultVisitorForm);
      }, 1500);
      await refreshVisitors();
    }
  }

  const filtered = visitors.filter((v) => {
    const matchesSearch =
      v.name.toLowerCase().includes(search.toLowerCase()) ||
      v.flatNo.toLowerCase().includes(search.toLowerCase()) ||
      v.residentName.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = filterStatus === 'all' || v.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  // Counts
  const counts: Record<Visitor['status'], number> = {
    expected: 0,
    approved: 0,
    inside: 0,
    exited: 0,
    rejected: 0,
  };
  visitors.forEach((v) => {
    if (counts[v.status] !== undefined) counts[v.status]++;
  });

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">Visitor Log</h2>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
            Today&apos;s entries &bull; Gate 1 &bull; Green Valley Residency
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Add Visitor
        </button>
      </div>

      {/* Add Visitor Form */}
      {showForm && (
        <Card padding="md">
          <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 mb-4">Register a Visitor</h3>
          {submitted ? (
            <div className="flex items-center gap-2 text-green-600 dark:text-green-400 py-4">
              <CheckCircle2 className="w-5 h-5" />
              <span className="text-sm font-medium">Visitor registered successfully! Added to visitor log.</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-neutral-600 dark:text-neutral-300">Visitor Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Ravi Kumar"
                  className="px-3 py-2 text-sm border border-neutral-200 dark:border-[#2a3547] bg-white dark:bg-[#1a2232] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-neutral-600 dark:text-neutral-300">Purpose *</label>
                <select
                  value={form.purpose}
                  onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                  className="px-3 py-2 text-sm border border-neutral-200 dark:border-[#2a3547] bg-white dark:bg-[#1a2232] text-neutral-800 dark:text-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                >
                  <option value="guest">Guest / Family</option>
                  <option value="service">Service Professional</option>
                  <option value="cab">Cab / Driver</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-neutral-600 dark:text-neutral-300">Flat Number *</label>
                <input
                  required
                  value={form.flatNo}
                  onChange={(e) => setForm({ ...form, flatNo: e.target.value })}
                  placeholder="e.g. 204 or A-204"
                  className="px-3 py-2 text-sm border border-neutral-200 dark:border-[#2a3547] bg-white dark:bg-[#1a2232] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-neutral-600 dark:text-neutral-300">Block</label>
                <input
                  value={form.block}
                  onChange={(e) => setForm({ ...form, block: e.target.value })}
                  placeholder="e.g. A (optional)"
                  className="px-3 py-2 text-sm border border-neutral-200 dark:border-[#2a3547] bg-white dark:bg-[#1a2232] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-neutral-600 dark:text-neutral-300">Resident Name</label>
                <input
                  value={form.residentName}
                  onChange={(e) => setForm({ ...form, residentName: e.target.value })}
                  placeholder="e.g. Rahul Sharma (optional)"
                  className="px-3 py-2 text-sm border border-neutral-200 dark:border-[#2a3547] bg-white dark:bg-[#1a2232] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-neutral-600 dark:text-neutral-300">Phone Number</label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="e.g. 9876543210 (optional)"
                  className="px-3 py-2 text-sm border border-neutral-200 dark:border-[#2a3547] bg-white dark:bg-[#1a2232] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-neutral-600 dark:text-neutral-300">Expected Date</label>
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="px-3 py-2 text-sm border border-neutral-200 dark:border-[#2a3547] bg-white dark:bg-[#1a2232] text-neutral-900 dark:text-neutral-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-neutral-600 dark:text-neutral-300">Expected Time</label>
                <input
                  type="time"
                  value={form.time}
                  onChange={(e) => setForm({ ...form, time: e.target.value })}
                  className="px-3 py-2 text-sm border border-neutral-200 dark:border-[#2a3547] bg-white dark:bg-[#1a2232] text-neutral-900 dark:text-neutral-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
                />
              </div>

              <div className="sm:col-span-2 flex gap-3 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold px-5 py-2 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Creating Pass…' : 'Create Visitor Pass'}
                </button>
                <button
                  type="button"
                  onClick={() => { setShowForm(false); setForm(defaultVisitorForm); }}
                  className="text-sm text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100 font-medium px-4 py-2 rounded-lg border border-neutral-200 dark:border-[#2a3547] hover:bg-neutral-50 dark:hover:bg-[#1a2232] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </Card>
      )}

      {/* Stat Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          {
            label: 'Expected',
            status: 'expected' as const,
            icon: <Clock className="w-4 h-4 text-blue-500 dark:text-blue-400" />,
            bg: 'bg-blue-50/80 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40',
            activeRing: 'ring-2 ring-blue-500/50',
          },
          {
            label: 'Approved',
            status: 'approved' as const,
            icon: <CheckCircle2 className="w-4 h-4 text-amber-500 dark:text-amber-400" />,
            bg: 'bg-amber-50/80 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/40',
            activeRing: 'ring-2 ring-amber-500/50',
          },
          {
            label: 'Inside',
            status: 'inside' as const,
            icon: <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
            bg: 'bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40',
            activeRing: 'ring-2 ring-emerald-500/50',
          },
          {
            label: 'Exited',
            status: 'exited' as const,
            icon: <LogOut className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />,
            bg: 'bg-neutral-100/80 dark:bg-[#1a2232] border border-neutral-200 dark:border-[#2a3547]',
            activeRing: 'ring-2 ring-neutral-400/50',
          },
        ].map((s) => (
          <button
            key={s.label}
            onClick={() => setFilterStatus(filterStatus === s.status ? 'all' : s.status)}
            className={`${s.bg} rounded-xl p-4 flex items-center gap-3 text-left transition-all ${
              filterStatus !== 'all' && filterStatus !== s.status
                ? 'opacity-40 hover:opacity-75'
                : filterStatus === s.status
                ? `${s.activeRing} opacity-100 shadow-sm`
                : 'hover:opacity-90'
            }`}
          >
            <div className="p-2 rounded-lg bg-white/70 dark:bg-white/5 shrink-0">
              {s.icon}
            </div>
            <div>
              <p className="text-xl font-bold text-neutral-900 dark:text-neutral-100">{counts[s.status]}</p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">{s.label}</p>
            </div>
          </button>
        ))}
      </div>

      {/* Filter bar */}
      <Card padding="sm">
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 dark:text-neutral-500" />
            <input
              type="text"
              placeholder="Search visitor, flat or resident..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm border border-neutral-200 dark:border-[#2a3547] bg-white dark:bg-[#1a2232] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 transition-colors"
            />
          </div>
          <button
            onClick={() => setFilterStatus('all')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-neutral-200 dark:border-[#2a3547] rounded-lg hover:bg-neutral-50 dark:hover:bg-[#1a2232] text-neutral-600 dark:text-neutral-300 transition-colors"
          >
            <Filter className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      </Card>

      {/* Visitor List */}
      <Card padding="none">
        <div className="px-5 py-3.5 border-b border-neutral-100 dark:border-[#222b3d] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">All Entries ({filtered.length})</h3>
        </div>

        {loading ? (
          <div className="py-12 text-center text-neutral-400 dark:text-neutral-500 text-sm">Loading visitor log...</div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-neutral-400 dark:text-neutral-500 text-sm">No visitors match your filter.</div>
        ) : (
          <ul className="divide-y divide-neutral-100 dark:divide-[#222b3d]">
            {filtered.map((v) => {
              const sc = statusConfig[v.status] || statusConfig.expected;
              return (
                <li key={v.id} className="px-5 py-4 flex items-center gap-4 flex-wrap sm:flex-nowrap hover:bg-neutral-50/50 dark:hover:bg-[#161e2c]/50 transition-colors">
                  <Avatar name={v.name} size="md" />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-0.5">
                      <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">{v.name}</span>
                      <Badge variant={sc.variant} size="sm">{sc.label}</Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-500 dark:text-neutral-400">
                      <span className="flex items-center gap-1 capitalize">
                        {purposeIcon[v.purpose] || purposeIcon.guest}
                        {v.purpose}
                      </span>
                      <span className="flex items-center gap-1">
                        <Home className="w-3 h-3 text-neutral-400 dark:text-neutral-500" />
                        {v.flatNo} ({v.residentName})
                      </span>
                      {v.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="w-3 h-3 text-neutral-400 dark:text-neutral-500" />
                          {v.phone}
                        </span>
                      )}
                      {v.expectedAt && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-neutral-400 dark:text-neutral-500" />
                          Expected {new Date(v.expectedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                      {v.arrivedAt && (
                        <span>Arrived {new Date(v.arrivedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                      )}
                      {v.exitedAt && (
                        <span className="text-neutral-400 dark:text-neutral-500">
                          Exited {new Date(v.exitedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action button */}
                  {sc.next && sc.nextLabel && (
                    <button
                      onClick={() => advance(v.id, sc.next!)}
                      className="shrink-0 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shadow-sm"
                    >
                      {sc.nextLabel}
                    </button>
                  )}
                  {v.status === 'exited' && (
                    <span className="shrink-0 text-xs text-neutral-400 dark:text-neutral-500 italic">Done</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
