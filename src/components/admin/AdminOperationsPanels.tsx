import React, { useCallback, useEffect, useState } from 'react';
import { Download, Plus, Search, Upload } from 'lucide-react';
import type { Campaign, CampaignCategory } from '../../types';
import { formatDateShort, formatDateTime, formatInrFromPaise } from '../../utils/format';
import { adminFetch, uploadAdminImage } from './AdminApi';

interface DashboardData {
  metrics: {
    totalVerifiedPaise: number;
    successfulTransactions: number;
    pendingDonations: number;
    pendingAmountPaise: number;
    failedTransactions: number;
    activeCampaigns: number;
    totalDonors: number;
    unreadMessages: number;
    pendingVolunteers: number;
  };
  recentDonations: Array<{
    id: number;
    receipt_number: string;
    amount_paise: number;
    status: string;
    is_anonymous: number;
    donor_display_name: string;
    created_at: string;
    verified_at: string | null;
    campaign_title: string | null;
  }>;
  campaignPerformance: Campaign[];
  dailyTrends: Array<{ day: string; count: number; total_paise: number }>;
  recentAudit: Array<{
    id: number;
    action: string;
    entity_type: string;
    admin_name: string | null;
    created_at: string;
  }>;
}

export const AdminDashboardView: React.FC<{ token: string }> = ({ token }) => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      const res = await adminFetch<DashboardData>(`/dashboard?${qs.toString()}`, token);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [token, startDate, endDate]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !data) {
    return <p className="text-sm text-[#525B56]">Loading dashboard metrics...</p>;
  }
  if (error) {
    return <p className="text-sm text-[#DC2626]">{error}</p>;
  }
  if (!data) return null;

  const { metrics } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#242B27]">Overview</h1>
          <p className="text-xs text-[#525B56]">
            Live verified database figures. Pending or failed payments are strictly excluded from totals.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="date"
            aria-label="Start date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-2.5 py-1.5 bg-white border border-[#D5DFD8] rounded-lg"
          />
          <span className="text-[#78716C]">to</span>
          <input
            type="date"
            aria-label="End date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-2.5 py-1.5 bg-white border border-[#D5DFD8] rounded-lg"
          />
          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
              className="px-2.5 py-1.5 border border-[#D5DFD8] rounded-lg bg-white hover:bg-[#E4ECE6]"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#D5DFD8] rounded-xl p-5">
          <p className="text-xs text-[#525B56]">Total Verified Donations</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#145C43] tabular-nums">
            {formatInrFromPaise(metrics.totalVerifiedPaise)}
          </p>
          <p className="mt-1 text-xs text-[#78716C] tabular-nums">
            {metrics.successfulTransactions} verified transactions
          </p>
        </div>
        <div className="bg-white border border-[#D5DFD8] rounded-xl p-5">
          <p className="text-xs text-[#525B56]">Pending / Failed Orders</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#242B27] tabular-nums">
            {metrics.pendingDonations} / {metrics.failedTransactions}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">
            Excluded from fundraising totals
          </p>
        </div>
        <div className="bg-white border border-[#D5DFD8] rounded-xl p-5">
          <p className="text-xs text-[#525B56]">Active Campaigns & Donors</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#242B27] tabular-nums">
            {metrics.activeCampaigns} / {metrics.totalDonors}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">Published campaigns / total donors</p>
        </div>
        <div className="bg-white border border-[#D5DFD8] rounded-xl p-5">
          <p className="text-xs text-[#525B56]">Unread Inbox & Volunteers</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#242B27] tabular-nums">
            {metrics.unreadMessages} / {metrics.pendingVolunteers}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">Unread messages / new volunteers</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Donations */}
        <div className="lg:col-span-7 bg-white border border-[#D5DFD8] rounded-xl p-5">
          <h2 className="font-display text-lg font-semibold text-[#242B27] mb-3">
            Recent Donation Activity
          </h2>
          {data.recentDonations.length === 0 ? (
            <p className="text-sm text-[#525B56] py-6 text-center">
              No donation records yet. Verified and pending contributions will appear here.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="border-b border-[#D5DFD8] text-[#525B56]">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Receipt</th>
                    <th className="py-2 pr-3 font-medium">Donor</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4ECE6]">
                  {data.recentDonations.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2.5 pr-3 font-mono text-xs text-[#242B27]">{d.receipt_number}</td>
                      <td className="py-2.5 pr-3">
                        <span className="font-medium text-[#242B27] block">{d.donor_display_name}</span>
                        <span className="text-xs text-[#78716C]">{d.campaign_title || 'General Fund'}</span>
                      </td>
                      <td className="py-2.5 pr-3 capitalize">
                        <span
                          className={`text-xs font-semibold ${
                            d.status === 'verified'
                              ? 'text-[#16A34A]'
                              : d.status === 'failed'
                              ? 'text-[#DC2626]'
                              : 'text-[#D97706]'
                          }`}
                        >
                          {d.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-mono font-semibold tabular-nums">
                        {formatInrFromPaise(d.amount_paise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Campaign Performance & Audit */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#D5DFD8] rounded-xl p-5 space-y-3">
            <h2 className="font-display text-lg font-semibold text-[#242B27]">
              Campaign Performance
            </h2>
            <div className="space-y-3">
              {data.campaignPerformance.slice(0, 5).map((c) => (
                <div key={c.id} className="space-y-1">
                  <div className="flex justify-between text-xs gap-2">
                    <span className="font-medium text-[#242B27] truncate">{c.title}</span>
                    <span className="font-mono text-[#525B56] tabular-nums shrink-0">
                      {formatInrFromPaise(c.raised_amount_paise)} / {formatInrFromPaise(c.goal_amount_paise)}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-[#E8F0E9] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#145C43]"
                      style={{ width: `${Math.min(100, c.progress_percent)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#D5DFD8] rounded-xl p-5 space-y-3">
            <h2 className="font-display text-lg font-semibold text-[#242B27]">
              Recent Admin Activity
            </h2>
            {data.recentAudit.length === 0 ? (
              <p className="text-xs text-[#525B56]">No audit logs recorded yet.</p>
            ) : (
              <ul className="divide-y divide-[#E4ECE6] text-xs">
                {data.recentAudit.slice(0, 6).map((a) => (
                  <li key={a.id} className="py-2 flex items-center justify-between gap-2">
                    <span className="text-[#242B27]">
                      <span className="font-medium">{a.action}</span>
                      {a.admin_name ? ` · ${a.admin_name}` : ''}
                    </span>
                    <span className="text-[#78716C] shrink-0">{formatDateShort(a.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface DonationAdminRow {
  id: number;
  receipt_number: string;
  amount_paise: number;
  status: string;
  donor_display_name: string;
  donor_email: string;
  donor_phone: string;
  is_anonymous: number;
  campaign_title: string | null;
  payment_gateway: string;
  gateway_order_id: string | null;
  gateway_payment_id: string | null;
  utr_number?: string | null;
  payment_state?: string | null;
  verified_via: string | null;
  payment_method: string | null;
  created_at: string;
  verified_at: string | null;
}

export const AdminDonationsView: React.FC<{ token: string; isSuperAdmin: boolean }> = ({
  token,
  isSuperAdmin,
}) => {
  const [donations, setDonations] = useState<DonationAdminRow[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [reconcileTarget, setReconcileTarget] = useState<DonationAdminRow | null>(null);
  const [reconcileRef, setReconcileRef] = useState('');
  const [reconcileNote, setReconcileNote] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await adminFetch<{ donations: DonationAdminRow[] }>(`/donations?${qs.toString()}`, token);
      setDonations(res.donations);
    } finally {
      setLoading(false);
    }
  }, [token, statusFilter, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleExportCsv = async () => {
    const csvText = await adminFetch<string>('/donations/export.csv', token);
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sanwariya-donations-report.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleReconcile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reconcileTarget) return;
    setActionError(null);
    try {
      await adminFetch(`/donations/${reconcileTarget.id}/reconcile`, token, {
        method: 'POST',
        body: JSON.stringify({ gatewayPaymentId: reconcileRef, auditNote: reconcileNote }),
      });
      setReconcileTarget(null);
      setReconcileRef('');
      setReconcileNote('');
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Reconciliation failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#242B27]">Donation Ledger</h1>
          <p className="text-xs text-[#525B56]">
            Inspect payment verification records, search transactions, and export CSV reports.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleExportCsv()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#D5DFD8] bg-white text-xs font-semibold text-[#242B27] hover:bg-[#E4ECE6] self-start"
        >
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex items-center gap-1 bg-white border border-[#D5DFD8] p-1 rounded-lg">
          {['all', 'verified', 'pending', 'failed'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize ${
                statusFilter === st ? 'bg-[#145C43] text-white' : 'text-[#525B56] hover:text-[#242B27]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search receipt, donor, email, payment ID..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#D5DFD8] rounded-lg"
          />
        </div>
      </div>

      <div className="bg-white border border-[#D5DFD8] rounded-xl overflow-hidden">
        {loading ? (
          <p className="p-6 text-sm text-[#525B56]">Loading donations...</p>
        ) : donations.length === 0 ? (
          <p className="p-8 text-sm text-[#525B56] text-center">No donation records match your filter.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F8F6EF] border-b border-[#D5DFD8] text-[#525B56]">
                <tr>
                  <th className="py-3 px-4 font-medium">Receipt & Date</th>
                  <th className="py-3 px-4 font-medium">Donor</th>
                  <th className="py-3 px-4 font-medium">Campaign</th>
                  <th className="py-3 px-4 font-medium">Gateway / Verification</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 text-right font-medium">Amount</th>
                  {isSuperAdmin && <th className="py-3 px-4 text-right font-medium">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4ECE6]">
                {donations.map((d) => (
                  <tr key={d.id} className="hover:bg-[#F8F6EF]">
                    <td className="py-3 px-4">
                      <p className="font-mono font-semibold text-[#242B27]">{d.receipt_number}</p>
                      <p className="text-[#78716C]">{formatDateTime(d.created_at)}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#242B27]">{d.donor_display_name}</p>
                      <p className="text-[#78716C]">{d.donor_email}</p>
                    </td>
                    <td className="py-3 px-4 text-[#242B27]">
                      {d.campaign_title || 'General Fund'}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#525B56]">
                      <p>{d.gateway_payment_id || d.gateway_order_id || '-'}</p>
                      {d.utr_number && (
                        <p className="text-[#145C43] font-semibold">UTR: {d.utr_number}</p>
                      )}
                      <p>{d.verified_via || d.payment_gateway}</p>
                    </td>
                    <td className="py-3 px-4 capitalize font-semibold">
                      <span
                        className={
                          d.status === 'verified'
                            ? 'text-[#16A34A]'
                            : d.status === 'failed'
                            ? 'text-[#DC2626]'
                            : 'text-[#D97706]'
                        }
                      >
                        {d.status}
                        {d.payment_state ? ` (${d.payment_state})` : ''}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                      {formatInrFromPaise(d.amount_paise)}
                    </td>
                    {isSuperAdmin && (
                      <td className="py-3 px-4 text-right">
                        {d.status !== 'verified' && (
                          <button
                            type="button"
                            onClick={() => {
                              setReconcileTarget(d);
                              setReconcileRef(d.utr_number || d.gateway_payment_id || '');
                              setActionError(null);
                            }}
                            className="text-xs font-medium text-[#145C43] hover:underline"
                          >
                            Reconcile
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {reconcileTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleReconcile}
            className="bg-white border border-[#D5DFD8] rounded-xl p-6 max-w-md w-full space-y-4"
          >
            <h3 className="font-display text-lg font-semibold text-[#242B27]">
              Audit-Logged Payment Reconciliation
            </h3>
            <p className="text-xs text-[#525B56]">
              Only reconcile receipt <strong>{reconcileTarget.receipt_number}</strong> (
              {formatInrFromPaise(reconcileTarget.amount_paise)}) after confirming settlement in the payment gateway or bank statement.
            </p>
            <div>
              <label className="block text-xs font-medium mb-1">Verified Gateway / Bank Reference *</label>
              <input
                type="text"
                required
                value={reconcileRef}
                onChange={(e) => setReconcileRef(e.target.value)}
                placeholder="e.g. pay_N123456789"
                className="w-full px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Audit Justification *</label>
              <textarea
                rows={3}
                required
                value={reconcileNote}
                onChange={(e) => setReconcileNote(e.target.value)}
                placeholder="Explain bank/gateway settlement verification..."
                className="w-full px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
              />
            </div>
            {actionError && <p className="text-xs text-[#DC2626]">{actionError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReconcileTarget(null)}
                className="px-3.5 py-2 text-xs border border-[#D5DFD8] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-[#145C43] text-white rounded-lg"
              >
                Confirm Reconciliation
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

interface DonorAdminRow {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  address: string;
  anonymous_default: number;
  lifetime_paise: number;
  verified_count: number;
  latest_donation_at: string | null;
}

export const AdminDonorsView: React.FC<{ token: string }> = ({ token }) => {
  const [donors, setDonors] = useState<DonorAdminRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminFetch<{ donors: DonorAdminRow[] }>('/donors', token)
      .then((res) => setDonors(res.donors))
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#242B27]">Donor CRM</h1>
        <p className="text-xs text-[#525B56]">
          Verified contributor profiles, lifetime totals, and privacy preferences.
        </p>
      </div>

      <div className="bg-white border border-[#D5DFD8] rounded-xl overflow-hidden">
        {loading ? (
          <p className="p-6 text-sm text-[#525B56]">Loading donors...</p>
        ) : donors.length === 0 ? (
          <p className="p-8 text-sm text-[#525B56] text-center">No donor profiles recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F8F6EF] border-b border-[#D5DFD8] text-[#525B56]">
                <tr>
                  <th className="py-3 px-4 font-medium">Donor</th>
                  <th className="py-3 px-4 font-medium">Contact</th>
                  <th className="py-3 px-4 font-medium">Verified Count</th>
                  <th className="py-3 px-4 font-medium">Latest Donation</th>
                  <th className="py-3 px-4 text-right font-medium">Lifetime Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4ECE6]">
                {donors.map((d) => (
                  <tr key={d.id}>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#242B27]">{d.full_name}</p>
                      <p className="text-[#78716C]">
                        {d.anonymous_default ? 'Prefers anonymous display' : 'Standard display'}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-[#242B27]">{d.email}</p>
                      <p className="text-[#78716C]">{d.phone}</p>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">{d.verified_count}</td>
                    <td className="py-3 px-4 text-[#525B56]">
                      {d.latest_donation_at ? formatDateShort(d.latest_donation_at) : '-'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-[#145C43] tabular-nums">
                      {formatInrFromPaise(d.lifetime_paise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export const AdminCampaignsView: React.FC<{ token: string; onContentChanged: () => void }> = ({
  token,
  onContentChanged,
}) => {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [categories, setCategories] = useState<CampaignCategory[]>([]);
  const [editing, setEditing] = useState<
    (Partial<Campaign> & { goalRupees?: number; baseRaisedRupees?: number }) | null
  >(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await adminFetch<{ campaigns: Campaign[]; categories: CampaignCategory[] }>('/campaigns', token);
    setCampaigns(res.campaigns);
    setCategories(res.categories);
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const startNew = () => {
    setError(null);
    setEditing({
      title: '',
      short_description: '',
      full_description: '',
      category_id: categories[0]?.id ?? null,
      image_url: '',
      goalRupees: 100000,
      baseRaisedRupees: 0,
      status: 'draft',
      is_featured: 1,
      display_order: campaigns.length + 1,
      start_date: new Date().toISOString().slice(0, 10),
      end_date: '',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: editing.title,
        shortDescription: editing.short_description,
        fullDescription: editing.full_description,
        categoryId: editing.category_id,
        imageUrl: editing.image_url,
        goalRupees: editing.goalRupees ?? Math.round((editing.goal_amount_paise || 10000000) / 100),
        baseRaisedRupees:
          editing.baseRaisedRupees ?? Math.round((editing.base_raised_paise || 0) / 100),
        status: editing.status,
        isFeatured: Boolean(editing.is_featured),
        displayOrder: editing.display_order || 0,
        startDate: editing.start_date || null,
        endDate: editing.end_date || null,
      };

      if (editing.id) {
        await adminFetch(`/campaigns/${editing.id}`, token, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await adminFetch('/campaigns', token, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setEditing(null);
      await load();
      onContentChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save campaign.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadImage = async (file: File) => {
    try {
      const url = await uploadAdminImage(file, token);
      setEditing((prev) => (prev ? { ...prev, image_url: url } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    }
  };

  const handleDelete = async (id: number) => {
    await adminFetch(`/campaigns/${id}`, token, { method: 'DELETE' });
    await load();
    onContentChanged();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#242B27]">Campaign Management</h1>
          <p className="text-xs text-[#525B56]">
            Create, publish, pause, or feature campaigns. Public totals update automatically from verified donations.
          </p>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#145C43] text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> New Campaign
        </button>
      </div>

      {editing && (
        <form onSubmit={handleSave} className="bg-white border border-[#D5DFD8] rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#242B27]">
            {editing.id ? 'Edit Campaign' : 'Create Campaign'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Campaign Title *</label>
              <input
                type="text"
                required
                value={editing.title || ''}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={editing.category_id ?? ''}
                onChange={(e) => setEditing({ ...editing, category_id: Number(e.target.value) || null })}
                className="w-full px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Goal Amount (INR) *</label>
              <input
                type="number"
                required
                min={100}
                value={
                  editing.goalRupees ??
                  (editing.goal_amount_paise ? Math.round(editing.goal_amount_paise / 100) : 100000)
                }
                onChange={(e) => setEditing({ ...editing, goalRupees: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs font-mono border border-[#D5DFD8] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Initial / Prior Raised (INR)</label>
              <input
                type="number"
                min={0}
                value={
                  editing.baseRaisedRupees ??
                  (editing.base_raised_paise ? Math.round(editing.base_raised_paise / 100) : 0)
                }
                onChange={(e) => setEditing({ ...editing, baseRaisedRupees: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs font-mono border border-[#D5DFD8] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status</label>
              <select
                value={editing.status || 'draft'}
                onChange={(e) => setEditing({ ...editing, status: e.target.value as Campaign['status'] })}
                className="w-full px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Campaign Image URL or Upload</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={editing.image_url || ''}
                  onChange={(e) => setEditing({ ...editing, image_url: e.target.value })}
                  placeholder="/uploads/... or https://..."
                  className="flex-1 px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
                />
                <label className="inline-flex items-center gap-1 px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg cursor-pointer hover:bg-[#E4ECE6]">
                  <Upload className="w-3.5 h-3.5" /> Upload
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadImage(f);
                    }}
                  />
                </label>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium mb-1">Display Order</label>
                <input
                  type="number"
                  value={editing.display_order || 0}
                  onChange={(e) => setEditing({ ...editing, display_order: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
                />
              </div>
              <label className="flex items-center gap-2 pt-5 text-xs">
                <input
                  type="checkbox"
                  checked={Boolean(editing.is_featured)}
                  onChange={(e) => setEditing({ ...editing, is_featured: e.target.checked ? 1 : 0 })}
                  className="accent-[#145C43]"
                />
                Featured on Homepage
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Short Description *</label>
            <input
              type="text"
              required
              value={editing.short_description || ''}
              onChange={(e) => setEditing({ ...editing, short_description: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Full Campaign Details</label>
            <textarea
              rows={4}
              value={editing.full_description || ''}
              onChange={(e) => setEditing({ ...editing, full_description: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#D5DFD8] rounded-lg"
            />
          </div>

          {error && <p className="text-xs text-[#DC2626]">{error}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2 text-xs border border-[#D5DFD8] rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold bg-[#145C43] text-white rounded-lg"
            >
              {saving ? 'Saving...' : 'Save Campaign'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#D5DFD8] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F8F6EF] border-b border-[#D5DFD8] text-[#525B56]">
              <tr>
                <th className="py-3 px-4 font-medium">Campaign</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Raised / Goal</th>
                <th className="py-3 px-4 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4ECE6]">
              {campaigns.map((c) => (
                <tr key={c.id}>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#242B27]">{c.title}</p>
                    <p className="text-[#78716C]">
                      {c.category_name || 'General'} · Order #{c.display_order}
                      {c.is_featured ? ' · Featured' : ''}
                    </p>
                  </td>
                  <td className="py-3 px-4 capitalize font-medium">{c.status}</td>
                  <td className="py-3 px-4 font-mono tabular-nums">
                    {formatInrFromPaise(c.raised_amount_paise)} / {formatInrFromPaise(c.goal_amount_paise)} ({c.progress_percent}%)
                  </td>
                  <td className="py-3 px-4 text-right space-x-3">
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...c,
                          goalRupees: Math.round(c.goal_amount_paise / 100),
                          baseRaisedRupees: Math.round((c.base_raised_paise || 0) / 100),
                        })
                      }
                      className="text-[#145C43] font-medium hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(c.id)}
                      className="text-[#DC2626] font-medium hover:underline"
                    >
                      Archive/Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const AdminReportsView: React.FC<{ token: string }> = ({ token }) => {
  const [reports, setReports] = useState<{
    byCampaign: Array<{
      campaign_title: string;
      verified_count: number;
      verified_paise: number;
      pending_count: number;
      failed_count: number;
    }>;
    monthly: Array<{
      month: string;
      verified_count: number;
      verified_paise: number;
      failed_count: number;
    }>;
  } | null>(null);

  useEffect(() => {
    adminFetch<typeof reports>('/reports', token).then(setReports);
  }, [token]);

  if (!reports) return <p className="text-sm text-[#525B56]">Loading financial reports...</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#242B27]">Financial Reports</h1>
        <p className="text-xs text-[#525B56]">
          Campaign-wise and monthly reconciliation derived exclusively from backend transaction records.
        </p>
      </div>

      <div className="bg-white border border-[#D5DFD8] rounded-xl p-5 space-y-3">
        <h2 className="font-display text-lg font-semibold text-[#242B27]">Campaign-Wise Breakdown</h2>
        {reports.byCampaign.length === 0 ? (
          <p className="text-xs text-[#525B56]">No donations recorded yet.</p>
        ) : (
          <table className="w-full text-xs text-left">
            <thead className="border-b border-[#D5DFD8] text-[#525B56]">
              <tr>
                <th className="py-2 font-medium">Campaign</th>
                <th className="py-2 font-medium">Verified</th>
                <th className="py-2 font-medium">Pending / Failed</th>
                <th className="py-2 text-right font-medium">Total Verified</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4ECE6]">
              {reports.byCampaign.map((r) => (
                <tr key={r.campaign_title}>
                  <td className="py-2.5 font-medium text-[#242B27]">{r.campaign_title}</td>
                  <td className="py-2.5 font-mono tabular-nums">{r.verified_count}</td>
                  <td className="py-2.5 font-mono tabular-nums">
                    {r.pending_count} / {r.failed_count}
                  </td>
                  <td className="py-2.5 text-right font-mono font-semibold text-[#145C43] tabular-nums">
                    {formatInrFromPaise(r.verified_paise)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="bg-white border border-[#D5DFD8] rounded-xl p-5 space-y-3">
        <h2 className="font-display text-lg font-semibold text-[#242B27]">Monthly Ledger</h2>
        {reports.monthly.length === 0 ? (
          <p className="text-xs text-[#525B56]">No monthly records yet.</p>
        ) : (
          <table className="w-full text-xs text-left">
            <thead className="border-b border-[#D5DFD8] text-[#525B56]">
              <tr>
                <th className="py-2 font-medium">Month</th>
                <th className="py-2 font-medium">Verified Count</th>
                <th className="py-2 font-medium">Failed</th>
                <th className="py-2 text-right font-medium">Total Verified</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4ECE6]">
              {reports.monthly.map((m) => (
                <tr key={m.month}>
                  <td className="py-2.5 font-mono">{m.month}</td>
                  <td className="py-2.5 font-mono tabular-nums">{m.verified_count}</td>
                  <td className="py-2.5 font-mono tabular-nums">{m.failed_count}</td>
                  <td className="py-2.5 text-right font-mono font-semibold text-[#145C43] tabular-nums">
                    {formatInrFromPaise(m.verified_paise)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
