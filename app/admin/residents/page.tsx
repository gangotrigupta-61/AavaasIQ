'use client';

import { useState, useEffect, useTransition, useCallback, useRef } from 'react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import {
  Search, Phone, Building2, Loader2,
  ExternalLink, ShieldCheck, FileText, AlertCircle,
  RotateCcw, RefreshCw, X, UserCheck, ShieldAlert
} from 'lucide-react';
import { getAdminResidents } from '@/app/actions/analytics';
import {
  getResidentAgreementUrl,
  verifyResident,
  revokeResidentVerification,
} from '@/app/actions/verification';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { Resident } from '@/lib/types';
import { createClient } from '@/lib/supabase/client';

export default function AdminResidentsPage() {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [societyName, setSocietyName] = useState('Society');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filterBlock, setFilterBlock] = useState('All');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [filterVerification, setFilterVerification] = useState<'all' | 'pending' | 'verified' | 'unverified'>('all');
  const [, startTransition] = useTransition();

  // Per-resident UI states
  const [loadingAgreement, setLoadingAgreement] = useState<string | null>(null);
  const [loadingVerify, setLoadingVerify] = useState<string | null>(null);
  const [loadingRevoke, setLoadingRevoke] = useState<string | null>(null);
  const [actionError, setActionError] = useState<{ id: string; msg: string } | null>(null);

  // Confirmation modal state
  const [confirmModal, setConfirmModal] = useState<{
    open: boolean;
    type: 'verify' | 'revoke';
    resident: Resident | null;
  }>({ open: false, type: 'verify', resident: null });
  const [confirmAnimating, setConfirmAnimating] = useState(false);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  const loadResidents = useCallback(() => {
    startTransition(async () => {
      setLoading(true);
      setLoadError(null);
      const res = await getAdminResidents();
      if (res.error) {
        setLoadError(res.error);
      } else {
        if (res.data) setResidents(res.data);
        if (res.societyName) setSocietyName(res.societyName);
      }
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    loadResidents();

    // Subscribe to Supabase Realtime changes on society_memberships
    const supabase = createClient();
    const channel = supabase
      .channel('admin_memberships_realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'society_memberships',
        },
        async (payload) => {
          if (payload.eventType === 'UPDATE' && payload.new) {
            const updated = payload.new as {
              id?: string;
              user_id?: string;
              status?: string;
              verified_at?: string | null;
              agreement_path?: string | null;
            };
            setResidents((prev) =>
              prev.map((r) => {
                if (r.membershipId === updated.id || r.id === updated.user_id) {
                  const isVer = Boolean(updated.verified_at);
                  return {
                    ...r,
                    verificationStatus: isVer ? 'verified' : (updated.status === 'inactive' ? 'unverified' : 'pending'),
                    status: updated.status === 'active' ? 'active' : 'inactive',
                    verified_at: updated.verified_at ?? null,
                    agreementPath: updated.agreement_path || r.agreementPath,
                  };
                }
                return r;
              }),
            );
          } else {
            const res = await getAdminResidents();
            if (res.data) setResidents(res.data);
            if (res.societyName) setSocietyName(res.societyName);
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadResidents]);

  const blocks = ['All', ...Array.from(new Set(residents.map((r) => r.block))).sort()];

  const filtered = residents.filter((r) => {
    const matchesSearch =
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.flat.toLowerCase().includes(search.toLowerCase()) ||
      r.mobile.includes(search);
    const matchesBlock = filterBlock === 'All' || r.block === filterBlock;
    const matchesStatus = filterStatus === 'all' || r.status === filterStatus;
    const matchesVerification =
      filterVerification === 'all' ||
      r.verificationStatus === filterVerification;
    return matchesSearch && matchesBlock && matchesStatus && matchesVerification;
  });

  const verifiedCount = residents.filter((r) => r.verificationStatus === 'verified').length;
  const pendingCount = residents.filter((r) => r.verificationStatus === 'pending').length;

  async function handleViewAgreement(r: Resident) {
    if (!r.membershipId) {
      setActionError({ id: r.id, msg: 'Membership ID not available.' });
      return;
    }
    setActionError(null);
    setLoadingAgreement(r.id);
    try {
      const result = await getResidentAgreementUrl(r.membershipId);
      if (result.error) {
        setActionError({ id: r.id, msg: result.error });
        return;
      }
      if (result.url) {
        const link = document.createElement('a');
        link.href = result.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch {
      setActionError({ id: r.id, msg: 'Unable to open agreement. Please try again.' });
    } finally {
      setLoadingAgreement(null);
    }
  }

  function openConfirmModal(type: 'verify' | 'revoke', resident: Resident) {
    setConfirmModal({ open: true, type, resident });
    setConfirmAnimating(true);
    // Focus confirm button after animation
    setTimeout(() => confirmBtnRef.current?.focus(), 150);
  }

  function closeConfirmModal() {
    setConfirmAnimating(false);
    setTimeout(() => setConfirmModal({ open: false, type: 'verify', resident: null }), 200);
  }

  async function handleVerify(r: Resident) {
    if (!r.membershipId) {
      setActionError({ id: r.id, msg: 'Membership ID not available.' });
      return;
    }
    openConfirmModal('verify', r);
  }

  async function executeVerify(r: Resident) {
    closeConfirmModal();
    setActionError(null);
    setLoadingVerify(r.id);
    try {
      const result = await verifyResident(r.membershipId!);
      if (result.error) {
        setActionError({ id: r.id, msg: result.error });
        return;
      }
      // Optimistically update local state so admin sees instant change
      setResidents((prev) =>
        prev.map((resident) =>
          resident.id === r.id
            ? {
                ...resident,
                verificationStatus: 'verified',
                status: 'active',
                verified_at: new Date().toISOString(),
              }
            : resident,
        ),
      );
    } finally {
      setLoadingVerify(null);
    }
  }

  async function handleRevoke(r: Resident) {
    if (!r.membershipId) {
      setActionError({ id: r.id, msg: 'Membership ID not available.' });
      return;
    }
    openConfirmModal('revoke', r);
  }

  async function executeRevoke(r: Resident) {
    closeConfirmModal();
    setActionError(null);
    setLoadingRevoke(r.id);
    try {
      const result = await revokeResidentVerification(r.membershipId!);
      if (result.error) {
        setActionError({ id: r.id, msg: result.error });
        return;
      }
      // Optimistically update local state so admin sees instant change
      setResidents((prev) =>
        prev.map((resident) =>
          resident.id === r.id
            ? {
                ...resident,
                verificationStatus: 'pending',
                verified_at: null,
              }
            : resident,
        ),
      );
    } finally {
      setLoadingRevoke(null);
    }
  }

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">Residents Directory</h2>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
            {verifiedCount} verified · {pendingCount} pending verification · {societyName}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {pendingCount > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-lg">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                {pendingCount} resident{pendingCount > 1 ? 's' : ''} awaiting verification
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={loadResidents}
            disabled={loading}
            className="p-2 text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#1f2937] rounded-lg transition-colors"
            title="Refresh Directory"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {loadError && (
        <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-red-700 dark:text-red-300 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0 text-red-500" />
            <span>Failed to load residents: {loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadResidents}
            className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-medium transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* Filters */}
      <Card padding="md">
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
            <input
              type="text"
              placeholder="Search by name, flat or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm border border-neutral-200 dark:border-[#2a3547] bg-white dark:bg-[#1a2232] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
            />
          </div>

          {/* Block filter */}
          <select
            value={filterBlock}
            onChange={(e) => setFilterBlock(e.target.value)}
            className="px-3 py-2 text-sm border border-neutral-200 dark:border-[#2a3547] bg-white dark:bg-[#1a2232] text-neutral-800 dark:text-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
          >
            {blocks.map((b) => <option key={b}>{b === 'All' ? 'All Blocks' : `Block ${b}`}</option>)}
          </select>

          {/* Status filter */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as typeof filterStatus)}
            className="px-3 py-2 text-sm border border-neutral-200 dark:border-[#2a3547] bg-white dark:bg-[#1a2232] text-neutral-800 dark:text-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          {/* Verification filter */}
          <select
            value={filterVerification}
            onChange={(e) => setFilterVerification(e.target.value as typeof filterVerification)}
            className="px-3 py-2 text-sm border border-neutral-200 dark:border-[#2a3547] bg-white dark:bg-[#1a2232] text-neutral-800 dark:text-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
          >
            <option value="all">All Verification</option>
            <option value="verified">Verified</option>
            <option value="pending">Pending Verification</option>
            <option value="unverified">Unverified</option>
          </select>
        </div>
      </Card>

      {/* Residents Table */}
      <Card padding="none">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-neutral-400 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-primary-600" />
            <p className="text-sm">Loading resident memberships...</p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-100 dark:border-[#222b3d] bg-neutral-50 dark:bg-[#171f2e]">
                    <th className="text-left px-5 py-3 text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">Resident</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">Flat</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">Contact</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">Registered</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">Verification</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-50 dark:divide-[#222b3d]">
                  {filtered.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-12 text-neutral-400 text-sm">No registered residents found matching criteria.</td></tr>
                  ) : filtered.map((r) => (
                    <tr key={r.id} className="hover:bg-neutral-50 dark:hover:bg-[#171f2e]/60 transition-colors">

                      {/* Resident */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <Avatar name={r.name} size="sm" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-medium text-neutral-900 dark:text-neutral-100">{r.name}</span>
                              {r.verificationStatus === 'verified' && <VerifiedBadge size="xs" />}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Flat */}
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-1 text-neutral-700 dark:text-neutral-300 font-medium">
                          <Building2 className="w-3.5 h-3.5 text-neutral-400" />
                          {r.flat}
                        </span>
                      </td>

                      {/* Contact */}
                      <td className="px-5 py-4">
                        <p className="text-neutral-600 dark:text-neutral-300 flex items-center gap-1"><Phone className="w-3 h-3" /> {r.mobile}</p>
                      </td>

                      {/* Registered */}
                      <td className="px-5 py-4 text-neutral-500 dark:text-neutral-400 text-xs">
                        {new Date(r.joinedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </td>

                      {/* Verification Status */}
                      <td className="px-5 py-4">
                        {r.verificationStatus === 'verified' ? (
                          <div className="flex items-center gap-1.5">
                            <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                            <span className="text-xs font-semibold text-blue-700 dark:text-blue-300">Verified</span>
                          </div>
                        ) : r.verificationStatus === 'pending' ? (
                          <Badge variant="warning" size="sm">Pending Verification</Badge>
                        ) : (
                          <Badge variant="neutral" size="sm">Unverified</Badge>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          {/* View Agreement */}
                          {r.agreementPath ? (
                            <button
                              type="button"
                              disabled={loadingAgreement === r.id}
                              onClick={() => handleViewAgreement(r)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#2a3547] bg-white dark:bg-[#1a2232] text-neutral-700 dark:text-neutral-300 hover:border-primary-400 dark:hover:border-primary-600 hover:text-primary-600 dark:hover:text-primary-400 text-xs font-medium transition-colors disabled:opacity-50"
                              title="Open agreement PDF in new tab"
                            >
                              {loadingAgreement === r.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <FileText className="w-3.5 h-3.5" />
                              )}
                              View Agreement
                              <ExternalLink className="w-2.5 h-2.5" />
                            </button>
                          ) : (
                            <span
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-100 dark:border-[#222b3d] bg-neutral-50 dark:bg-[#151c28] text-neutral-400 dark:text-neutral-500 text-xs font-normal"
                              title="No agreement document uploaded for this resident"
                            >
                              <FileText className="w-3.5 h-3.5 text-neutral-300 dark:text-neutral-600" />
                              No Agreement
                            </span>
                          )}

                          {/* Verify Resident Option */}
                          {r.verificationStatus !== 'verified' ? (
                            <button
                              type="button"
                              disabled={loadingVerify === r.id}
                              onClick={() => handleVerify(r)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold transition-colors disabled:opacity-50 shadow-sm"
                              title="Approve and verify this resident"
                            >
                              {loadingVerify === r.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <ShieldCheck className="w-3.5 h-3.5" />
                              )}
                              Verify Resident
                            </button>
                          ) : (
                            /* Revoke Verification Option */
                            <button
                              type="button"
                              disabled={loadingRevoke === r.id}
                              onClick={() => handleRevoke(r)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-[#2a3547] bg-white dark:bg-[#1a2232] text-neutral-600 dark:text-neutral-300 hover:border-amber-400 hover:text-amber-600 dark:hover:text-amber-400 text-xs font-medium transition-colors disabled:opacity-50"
                              title="Revoke resident verification"
                            >
                              {loadingRevoke === r.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <RotateCcw className="w-3.5 h-3.5" />
                              )}
                              Revoke
                            </button>
                          )}

                          {/* Already verified date */}
                          {r.verificationStatus === 'verified' && r.verified_at && (
                            <span className="text-xs text-neutral-400 dark:text-neutral-500">
                              {new Date(r.verified_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                            </span>
                          )}
                        </div>

                        {/* Per-row error */}
                        {actionError?.id === r.id && (
                          <p className="mt-1.5 text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            {actionError.msg}
                          </p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-neutral-50 dark:divide-[#222b3d]">
              {filtered.length === 0 ? (
                <div className="py-12 text-center text-neutral-400 text-sm">No residents found.</div>
              ) : filtered.map((r) => (
                <div key={r.id} className="px-4 py-4 space-y-3">
                  {/* Top row: avatar + name + badges */}
                  <div className="flex items-start gap-3">
                    <Avatar name={r.name} size="sm" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                        <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">{r.name}</span>
                        {r.verificationStatus === 'verified' && <VerifiedBadge size="xs" />}
                      </div>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">{r.flat}</p>
                      <p className="text-xs text-neutral-400 mt-0.5">{r.mobile}</p>
                    </div>
                    {/* Verification Badge */}
                    <div>
                      {r.verificationStatus === 'verified' ? (
                        <Badge variant="info" size="sm">Verified</Badge>
                      ) : r.verificationStatus === 'pending' ? (
                        <Badge variant="warning" size="sm">Pending</Badge>
                      ) : (
                        <Badge variant="neutral" size="sm">Unverified</Badge>
                      )}
                    </div>
                  </div>

                  {/* Action buttons (mobile) */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {r.agreementPath ? (
                      <button
                        type="button"
                        disabled={loadingAgreement === r.id}
                        onClick={() => handleViewAgreement(r)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#2a3547] bg-white dark:bg-[#1a2232] text-neutral-700 dark:text-neutral-300 text-xs font-medium transition-colors disabled:opacity-50"
                      >
                        {loadingAgreement === r.id
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          : <FileText className="w-3.5 h-3.5" />}
                        View Agreement
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-100 dark:border-[#222b3d] bg-neutral-50 dark:bg-[#151c28] text-neutral-400 dark:text-neutral-500 text-xs font-normal">
                        <FileText className="w-3.5 h-3.5 text-neutral-300 dark:text-neutral-600" />
                        No Agreement
                      </span>
                    )}
                    {r.verificationStatus !== 'verified' ? (
                      <button
                        type="button"
                        disabled={loadingVerify === r.id}
                        onClick={() => handleVerify(r)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                      >
                        {loadingVerify === r.id
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          : <ShieldCheck className="w-3.5 h-3.5" />}
                        Verify Resident
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={loadingRevoke === r.id}
                        onClick={() => handleRevoke(r)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#2a3547] bg-white dark:bg-[#1a2232] text-neutral-600 dark:text-neutral-300 hover:border-amber-400 hover:text-amber-600 text-xs font-medium transition-colors disabled:opacity-50"
                      >
                        {loadingRevoke === r.id
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          : <RotateCcw className="w-3.5 h-3.5" />}
                        Revoke
                      </button>
                    )}
                  </div>

                  {/* Mobile action error */}
                  {actionError?.id === r.id && (
                    <p className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 shrink-0" />
                      {actionError.msg}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="px-5 py-3 border-t border-neutral-100 dark:border-[#222b3d] bg-neutral-50 dark:bg-[#171f2e] rounded-b-xl">
              <p className="text-xs text-neutral-400">
                Showing {filtered.length} of {residents.length} residents
                {pendingCount > 0 && (
                  <span className="ml-2 text-amber-600 dark:text-amber-400 font-medium">
                    · {pendingCount} pending verification
                  </span>
                )}
              </p>
            </div>
          </>
        )}
      </Card>

      {/* ── Confirmation Modal ── */}
      {confirmModal.open && confirmModal.resident && (
        <div
          className={`fixed inset-0 z-[9999] flex items-center justify-center p-4 transition-all duration-200 ${
            confirmAnimating ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={closeConfirmModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-modal-title"
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-sm" />

          {/* Modal Panel */}
          <div
            className={`relative w-full max-w-md bg-white dark:bg-[#1a2232] rounded-2xl shadow-2xl dark:shadow-black/40 border border-neutral-200/60 dark:border-[#2a3547] overflow-hidden transition-all duration-200 ${
              confirmAnimating
                ? 'scale-100 translate-y-0'
                : 'scale-95 translate-y-2'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Accent bar at top */}
            <div
              className={`h-1 w-full ${
                confirmModal.type === 'verify'
                  ? 'bg-gradient-to-r from-emerald-400 via-green-500 to-teal-500'
                  : 'bg-gradient-to-r from-amber-400 via-orange-500 to-red-400'
              }`}
            />

            {/* Close button */}
            <button
              type="button"
              onClick={closeConfirmModal}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 dark:text-neutral-500 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#222b3d] transition-colors"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Body */}
            <div className="px-6 pt-6 pb-2">
              {/* Icon */}
              <div
                className={`mx-auto w-14 h-14 rounded-2xl flex items-center justify-center mb-4 ${
                  confirmModal.type === 'verify'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 ring-1 ring-emerald-200 dark:ring-emerald-800/40'
                    : 'bg-amber-50 dark:bg-amber-950/40 ring-1 ring-amber-200 dark:ring-amber-800/40'
                }`}
              >
                {confirmModal.type === 'verify' ? (
                  <UserCheck className="w-7 h-7 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <ShieldAlert className="w-7 h-7 text-amber-600 dark:text-amber-400" />
                )}
              </div>

              {/* Title */}
              <h3
                id="confirm-modal-title"
                className="text-lg font-semibold text-neutral-900 dark:text-neutral-100 text-center"
              >
                {confirmModal.type === 'verify'
                  ? 'Verify Resident'
                  : 'Revoke Verification'}
              </h3>

              {/* Resident info card */}
              <div className="mt-4 flex items-center gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-[#151c28] border border-neutral-100 dark:border-[#222b3d]">
                <Avatar name={confirmModal.resident.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                    {confirmModal.resident.name}
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 flex items-center gap-1">
                    <Building2 className="w-3 h-3" />
                    {confirmModal.resident.flat}
                    <span className="mx-1">·</span>
                    <Phone className="w-3 h-3" />
                    {confirmModal.resident.mobile}
                  </p>
                </div>
              </div>

              {/* Description */}
              <p className="mt-4 text-sm text-neutral-600 dark:text-neutral-400 text-center leading-relaxed">
                {confirmModal.type === 'verify' ? (
                  <>
                    This will approve <span className="font-medium text-neutral-800 dark:text-neutral-200">{confirmModal.resident.name}</span> as a verified society resident and grant them <span className="font-medium text-emerald-600 dark:text-emerald-400">full resident access</span>.
                  </>
                ) : (
                  <>
                    This will revoke verification for <span className="font-medium text-neutral-800 dark:text-neutral-200">{confirmModal.resident.name}</span> and set their status back to <span className="font-medium text-amber-600 dark:text-amber-400">Pending Verification</span>.
                  </>
                )}
              </p>
            </div>

            {/* Actions */}
            <div className="px-6 py-5 flex items-center gap-3 justify-end">
              <button
                type="button"
                onClick={closeConfirmModal}
                className="px-4 py-2.5 rounded-xl text-sm font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 bg-neutral-100 dark:bg-[#222b3d] hover:bg-neutral-200 dark:hover:bg-[#2a3547] border border-neutral-200 dark:border-[#2a3547] transition-all duration-150"
              >
                Cancel
              </button>
              <button
                ref={confirmBtnRef}
                type="button"
                onClick={() => {
                  if (confirmModal.type === 'verify' && confirmModal.resident) {
                    executeVerify(confirmModal.resident);
                  } else if (confirmModal.type === 'revoke' && confirmModal.resident) {
                    executeRevoke(confirmModal.resident);
                  }
                }}
                className={`px-5 py-2.5 rounded-xl text-sm font-semibold text-white shadow-lg transition-all duration-150 flex items-center gap-2 ${
                  confirmModal.type === 'verify'
                    ? 'bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 shadow-emerald-500/20 dark:shadow-emerald-500/10'
                    : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 shadow-amber-500/20 dark:shadow-amber-500/10'
                }`}
              >
                {confirmModal.type === 'verify' ? (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    Verify Resident
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-4 h-4" />
                    Revoke Verification
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
