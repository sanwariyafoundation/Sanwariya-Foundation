import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  ChevronRight,
  Database,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { adminFetch } from './AdminApi';

type SubTab =
  | 'overview'
  | 'qr'
  | 'campaigns'
  | 'predictions'
  | 'sessions'
  | 'meta'
  | 'assistant';

interface OverviewResponse {
  dateRange: { startDate: string; endDate: string };
  visitors: { totalVisitors: number; totalSessions: number; returningSessions: number };
  funnel: {
    sessions: number;
    campaignInterestSessions: number;
    donatePageSessions: number;
    formStartedSessions: number;
    qrGeneratedSessions: number;
    engagedQrSessions: number;
    highEngagementSessions: number;
    utrSubmittedSessions: number;
    verifiedDonations: number;
  };
  financials: {
    totalOrders: number;
    verifiedDonations: number;
    pendingDonations: number;
    awaitingUtrReview: number;
    terminalFailedExpired: number;
    verifiedAmountInr: number;
  };
  qrEngagementSummary: { avgForegroundSeconds: number; returnedFromAppSessions: number };
  deviceBreakdown: Array<{ device: string; sessions: number; qr_sessions: number; verified: number }>;
  sourceBreakdown: Array<{
    source: string;
    sessions: number;
    qr_sessions: number;
    utr_submitted: number;
    verified: number;
    verified_paise: number;
  }>;
  dailyTrend: Array<{
    day: string;
    total_orders: number;
    verified_orders: number;
    verified_paise: number;
  }>;
}

interface QrBehaviourResponse {
  stateCounts: Array<{ state: string; count: number }>;
  metrics: {
    total_sessions: number;
    total_qr_opens: number;
    total_qr_returns: number;
    total_qr_refreshes: number;
    total_qr_copies: number;
    total_qr_downloads: number;
    total_instructions_opens: number;
    total_visibility_switches: number;
    avg_foreground_ms: number | null;
    avg_hidden_ms: number | null;
    avg_first_return_ms: number | null;
    avg_time_to_utr_ms: number | null;
    avg_utr_to_verified_ms: number | null;
    high_engagement_count: number;
    utr_submitted_count: number;
  } | null;
  outcomeComparison: Array<{
    high_engagement_flag: number;
    total: number;
    verified: number;
    pending_utr: number;
    dropped_or_expired: number;
  }>;
}

interface AmountsResponse {
  tiers: Array<{
    amount_inr: number;
    tier_type: string;
    total_attempts: number;
    verified_count: number;
    pending_utr_count: number;
    failed_expired_count: number;
    verified_paise: number;
  }>;
  selectionEvents: Array<{ amount_inr: number; selection_clicks: number }>;
}

interface CampaignsResponse {
  campaigns: Array<{
    id: number;
    slug: string;
    title: string;
    interest_sessions: number;
    total_orders: number;
    verified_orders: number;
    pending_utr_orders: number;
    failed_expired_orders: number;
    verified_paise: number;
  }>;
  generalFund: {
    total_orders: number;
    verified_orders: number;
    pending_utr_orders: number;
    failed_expired_orders: number;
    verified_paise: number;
  } | null;
  insights: Array<{
    id: string;
    category: string;
    severity: 'info' | 'warning' | 'actionable';
    title: string;
    evidence: string;
    recommendation: string;
    sampleSize: number;
  }>;
}

interface PredictionsResponse {
  audit: {
    totalDonations: number;
    verifiedCount: number;
    failedCancelledExpiredCount: number;
    pendingUncertainCount: number;
    refundedCount: number;
    withValidTimestamps: number;
    withBehaviouralEvents: number;
    trainableLabeledCount: number;
    excludedCount: number;
    exclusionReasons: {
      pendingOrUncertainOutcome: number;
      refundedAfterSuccess: number;
      missingTimestampOrInvalidAmount: number;
    };
    minimumRequired: { labeledTotal: number; minPositives: number; minNegatives: number };
    isReadyForPrediction: boolean;
    readinessStatus: 'READY' | 'INSUFFICIENT_DATA';
    readinessMessage: string;
  };
  validationMetrics: {
    trainCount: number;
    validationCount: number;
    validationPositiveCount: number;
    validationNegativeCount: number;
    baselinePositiveRate: number;
    accuracy: number;
    precision: number;
    recall: number;
    f1Score: number;
    falsePositiveRate: number;
    brierScore: number;
    topFeatureWeights: Array<{
      feature: string;
      label: string;
      weight: number;
      direction: string;
    }>;
  } | null;
  recentPredictions: Array<{
    donation_session_id: string;
    readiness_status: string;
    estimated_probability: number | null;
    likelihood_band: string;
    evidence_quality: string;
    top_factors_json: string;
    amount_paise: number | null;
    behavioural_state: string | null;
    foreground_qr_ms: number | null;
    financial_status: string | null;
    financial_payment_state: string | null;
  }>;
  note: string;
}

interface SessionsResponse {
  sessions: Array<{
    donation_session_id: string;
    campaign_slug: string;
    campaign_title: string | null;
    amount_paise: number;
    behavioural_state: string;
    high_engagement_flag: number;
    attribution_source: string;
    utm_campaign: string;
    foreground_qr_ms: number;
    hidden_qr_ms: number;
    qr_return_count: number;
    qr_download_count: number;
    qr_copy_count: number;
    instructions_open_count: number;
    device_category: string;
    last_activity_at: string;
    financial_status: string | null;
    financial_payment_state: string | null;
    has_utr: number | null;
    prediction_readiness: string | null;
    estimated_probability: number | null;
    likelihood_band: string | null;
  }>;
}

interface SessionJourneyResponse {
  session: Record<string, unknown> | null;
  donation: Record<string, unknown> | null;
  prediction: Record<string, unknown> | null;
  timeline: Array<{
    timestamp: string;
    source: string;
    eventName: string;
    pagePath?: string;
    detail: string;
  }>;
}

interface MetaStatusResponse {
  status: {
    pixelId: string;
    graphApiVersion: string;
    primaryConversionEvent: string;
    currency: string;
    capiTokenConfigured: boolean;
    testEventCodeConfigured: boolean;
    marketingTokenConfigured: boolean;
    adAccountIdConfigured: boolean;
    adAccountIdNormalized: string;
    capabilities: {
      pixelConfigured: boolean;
      capiConfigured: boolean;
      marketingApiConfigured: boolean;
      honestStatusLabel: string;
      honestDetail: string;
    };
    persistenceStatus: {
      backend: string;
      persistentAcrossInstances: boolean;
      architectureWarning: string;
    };
    capiDeliverySummary: {
      sent: number;
      failed: number;
      pending: number;
      skippedUnconfigured: number;
      lastSentAt: string | null;
      lastError: string | null;
      lastFbtraceId: string | null;
    };
    lastMarketingSync: {
      sourceType: string;
      status: string;
      recordsCount: number;
      errorMessage: string;
      finishedAt: string;
    } | null;
    reportingRowsCount: number;
  };
  comparison: Array<{
    campaignKey: string;
    sourceType: string;
    metaSpendInr: number;
    metaClicks: number;
    metaReportedDonations: number;
    metaReportedValueInr: number;
    firstPartySessions: number;
    qrGeneratedSessions: number;
    utrSubmittedSessions: number;
    verifiedDonations: number;
    verifiedRevenueInr: number;
    attributedGapNotice: string;
  }>;
  insights: CampaignsResponse['insights'];
  reportingRows: Array<Record<string, unknown>>;
}

interface AssistantAnswer {
  answered: boolean;
  intent: string;
  answer: string;
  metrics: Array<{ label: string; value: string | number }>;
  sampleSize: number;
  dateRange: { startDate: string; endDate: string; label: string };
  dataSource: string;
  caveats: string[];
}

const SUGGESTED_QUESTIONS = [
  'How many visitors viewed the QR code without paying?',
  'Which campaign had the highest donation abandonment rate?',
  'How many donors returned after backgrounding the QR page?',
  'What is the conversion rate from Meta ads vs direct traffic?',
  'Which donation amounts convert best?',
  'What is the average time from QR generation to UTR submission?',
  'Do returning visitors convert better than first-time visitors?',
  'Are mobile or desktop donors completing payments more often?',
  'Is the historical dataset sufficient for prediction?',
];

function msToHuman(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return '—';
  const sec = Math.round(ms / 1000);
  if (sec < 60) return `${sec}s`;
  return `${Math.floor(sec / 60)}m ${sec % 60}s`;
}

export const AdminIntelligencePanel: React.FC<{ token: string; isSuperAdmin: boolean }> = ({
  token,
  isSuperAdmin,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('overview');
  const [startDate, setStartDate] = useState('2024-01-01');
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [deviceFilter, setDeviceFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [qrData, setQrData] = useState<QrBehaviourResponse | null>(null);
  const [amountsData, setAmountsData] = useState<AmountsResponse | null>(null);
  const [campaignsData, setCampaignsData] = useState<CampaignsResponse | null>(null);
  const [predictionsData, setPredictionsData] = useState<PredictionsResponse | null>(null);
  const [sessionsData, setSessionsData] = useState<SessionsResponse | null>(null);
  const [metaData, setMetaData] = useState<MetaStatusResponse | null>(null);

  const [sessionQuery, setSessionQuery] = useState('');
  const [sessionStateFilter, setSessionStateFilter] = useState('all');
  const [selectedJourney, setSelectedJourney] = useState<SessionJourneyResponse | null>(null);
  const [loadingJourney, setLoadingJourney] = useState(false);

  const [metaSyncing, setMetaSyncing] = useState(false);
  const [metaFeedback, setMetaFeedback] = useState<string | null>(null);
  const [manualFormat, setManualFormat] = useState<'csv' | 'json'>('csv');
  const [manualPayload, setManualPayload] = useState(
    'campaign_name,adset_name,date_start,date_stop,impressions,clicks,spend,meta_reported_donations,meta_reported_value\nGau_Seva_Awareness,Mobile_Feed,2026-12-01,2026-12-12,4200,118,850,4,1504'
  );
  const [retentionDays, setRetentionDays] = useState('90');

  const [assistantQuestion, setAssistantQuestion] = useState('');
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantResult, setAssistantResult] = useState<AssistantAnswer | null>(null);

  const loadCurrentTab = useCallback(async () => {
    setLoading(true);
    setError(null);
    const qs = new URLSearchParams({
      startDate,
      endDate,
      device: deviceFilter,
      source: sourceFilter,
    }).toString();

    try {
      if (subTab === 'overview') {
        const res = await adminFetch<OverviewResponse>(`/intelligence/overview?${qs}`, token);
        setOverview(res);
      } else if (subTab === 'qr') {
        const res = await adminFetch<QrBehaviourResponse>(`/intelligence/qr-behaviour?${qs}`, token);
        setQrData(res);
      } else if (subTab === 'campaigns') {
        const [amtRes, campRes] = await Promise.all([
          adminFetch<AmountsResponse>(`/intelligence/amounts?${qs}`, token),
          adminFetch<CampaignsResponse>(`/intelligence/campaigns?${qs}`, token),
        ]);
        setAmountsData(amtRes);
        setCampaignsData(campRes);
      } else if (subTab === 'predictions') {
        const res = await adminFetch<PredictionsResponse>('/intelligence/predictions', token);
        setPredictionsData(res);
      } else if (subTab === 'sessions') {
        const sq = new URLSearchParams({
          q: sessionQuery,
          state: sessionStateFilter,
          limit: '50',
        }).toString();
        const res = await adminFetch<SessionsResponse>(`/intelligence/sessions?${sq}`, token);
        setSessionsData(res);
      } else if (subTab === 'meta') {
        const res = await adminFetch<MetaStatusResponse>(`/intelligence/meta-status?${qs}`, token);
        setMetaData(res);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics view.');
    } finally {
      setLoading(false);
    }
  }, [subTab, startDate, endDate, deviceFilter, sourceFilter, sessionQuery, sessionStateFilter, token]);

  useEffect(() => {
    if (subTab !== 'assistant') {
      void loadCurrentTab();
    }
  }, [subTab, loadCurrentTab]);

  const openSessionJourney = async (ref: string) => {
    setLoadingJourney(true);
    try {
      const journey = await adminFetch<SessionJourneyResponse>(
        `/intelligence/sessions/${encodeURIComponent(ref)}`,
        token
      );
      setSelectedJourney(journey);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load session journey.');
    } finally {
      setLoadingJourney(false);
    }
  };

  const handleMetaSync = async () => {
    setMetaSyncing(true);
    setMetaFeedback(null);
    try {
      const res = await adminFetch<{ ok: boolean; recordsSynced: number; error?: string }>(
        '/intelligence/meta/sync',
        token,
        { method: 'POST', body: JSON.stringify({ datePreset: 'last_30d' }) }
      );
      setMetaFeedback(`Meta API sync succeeded: ${res.recordsSynced} campaign row(s) updated.`);
      await loadCurrentTab();
    } catch (err) {
      setMetaFeedback(err instanceof Error ? err.message : 'Meta Marketing API sync could not run.');
    } finally {
      setMetaSyncing(false);
    }
  };

  const handleManualImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setMetaFeedback(null);
    try {
      const res = await adminFetch<{ ok: boolean; imported: number; error?: string }>(
        '/intelligence/meta/import',
        token,
        {
          method: 'POST',
          body: JSON.stringify({ format: manualFormat, payload: manualPayload }),
        }
      );
      setMetaFeedback(`Manual report imported cleanly (${res.imported} row(s) saved as manual_import).`);
      await loadCurrentTab();
    } catch (err) {
      setMetaFeedback(err instanceof Error ? err.message : 'Manual report import failed.');
    }
  };

  const handleRetentionCleanup = async () => {
    setMetaFeedback(null);
    try {
      const res = await adminFetch<{
        deletedEvents: number;
        deletedExpiredSessions: number;
        retainedDays: number;
      }>('/intelligence/retention/cleanup', token, {
        method: 'POST',
        body: JSON.stringify({ retentionDays: Number(retentionDays || 90) }),
      });
      setMetaFeedback(
        `Retention cleanup completed (>${res.retainedDays}d): removed ${res.deletedEvents} event(s) and ${res.deletedExpiredSessions} unlinked session(s).`
      );
    } catch (err) {
      setMetaFeedback(err instanceof Error ? err.message : 'Retention cleanup failed.');
    }
  };

  const handleAskAssistant = async (overrideQuestion?: string) => {
    const q = (overrideQuestion ?? assistantQuestion).trim();
    if (!q) return;
    if (overrideQuestion) setAssistantQuestion(overrideQuestion);
    setAssistantLoading(true);
    setError(null);
    try {
      const res = await adminFetch<AssistantAnswer>('/intelligence/assistant', token, {
        method: 'POST',
        body: JSON.stringify({ question: q, startDate, endDate }),
      });
      setAssistantResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assistant query failed.');
    } finally {
      setAssistantLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Integrity Notice */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#D5DFD8] pb-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#145C43]">
            DONOR INTELLIGENCE &amp; META ANALYTICS
          </p>
          <h1 className="font-display text-2xl font-semibold text-[#242B27]">
            Behavioural Funnel, QR Telemetry &amp; Attribution Console
          </h1>
          <p className="text-xs text-[#525B56] mt-1">
            Strict separation enforced: Behavioural Engagement ≠ Payment · Predictions ≠ Verified Donations · Meta Attribution ≠ Bank Confirmation
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadCurrentTab()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#D5DFD8] bg-white hover:bg-[#F4F8F5] text-xs font-medium text-[#242B27] shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* Sub-navigation Bar */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#D5DFD8] pb-3">
        {(
          [
            { id: 'overview', label: 'Overview & Funnel' },
            { id: 'qr', label: 'QR Behaviour' },
            { id: 'campaigns', label: 'Amounts & Campaigns' },
            { id: 'predictions', label: 'Prediction Readiness' },
            { id: 'sessions', label: 'Session Journeys' },
            { id: 'meta', label: 'Meta Integration & Sync' },
            { id: 'assistant', label: 'Intelligence Assistant' },
          ] as Array<{ id: SubTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              subTab === tab.id
                ? 'bg-[#145C43] text-white'
                : 'bg-white border border-[#D5DFD8] text-[#525B56] hover:text-[#242B27]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Global Filter Bar */}
      <div className="bg-white border border-[#D5DFD8] rounded-xl p-3.5 flex flex-wrap items-center gap-3 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#525B56]">
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#145C43]" />
          Filters:
        </span>
        <label className="inline-flex items-center gap-1.5 text-[#525B56]">
          <span>From</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="border border-[#D5DFD8] rounded-md px-2 py-1 font-mono text-xs text-[#242B27]"
          />
        </label>
        <label className="inline-flex items-center gap-1.5 text-[#525B56]">
          <span>To</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="border border-[#D5DFD8] rounded-md px-2 py-1 font-mono text-xs text-[#242B27]"
          />
        </label>
        <select
          value={deviceFilter}
          onChange={(e) => setDeviceFilter(e.target.value)}
          className="border border-[#D5DFD8] rounded-md px-2.5 py-1 text-xs text-[#242B27] bg-white"
        >
          <option value="all">All Devices</option>
          <option value="mobile">Mobile</option>
          <option value="desktop">Desktop</option>
          <option value="tablet">Tablet</option>
        </select>
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="border border-[#D5DFD8] rounded-md px-2.5 py-1 text-xs text-[#242B27] bg-white"
        >
          <option value="all">All Traffic Sources</option>
          <option value="direct">Direct</option>
          <option value="meta_social">Meta Social / Ads</option>
          <option value="search">Search</option>
          <option value="other_referral">Other Referral</option>
        </select>
      </div>

      {error && (
        <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] rounded-xl px-4 py-3 text-xs">
          {error}
        </div>
      )}

      {/* 1. OVERVIEW & FUNNEL */}
      {subTab === 'overview' && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white border border-[#D5DFD8] rounded-xl p-4">
              <p className="text-[11px] font-medium uppercase tracking-wide text-[#525B56]">
                First-Party Sessions
              </p>
              <p className="font-mono text-2xl font-semibold text-[#242B27] tabular-nums mt-1">
                {overview.visitors.totalSessions}
              </p>
              <p className="text-xs text-[#525B56] mt-1 tabular-nums">
                {overview.visitors.totalVisitors} visitors · {overview.visitors.returningSessions} returning
              </p>
            </div>

            <div className="bg-white border border-[#D5DFD8] rounded-xl p-4">
              <p className="text-[11px] font-medium uppercase tracking-wide text-[#525B56]">
                QR Sessions Generated
              </p>
              <p className="font-mono text-2xl font-semibold text-[#242B27] tabular-nums mt-1">
                {overview.funnel.qrGeneratedSessions}
              </p>
              <p className="text-xs text-[#525B56] mt-1 tabular-nums">
                {overview.funnel.highEngagementSessions} high engagement · Avg{' '}
                {overview.qrEngagementSummary.avgForegroundSeconds}s FG
              </p>
            </div>

            <div className="bg-white border border-[#D5DFD8] rounded-xl p-4">
              <p className="text-[11px] font-medium uppercase tracking-wide text-[#525B56]">
                UTR Submitted (Pending Review)
              </p>
              <p className="font-mono text-2xl font-semibold text-[#92400E] tabular-nums mt-1">
                {overview.financials.awaitingUtrReview}
              </p>
              <p className="text-xs text-[#525B56] mt-1 tabular-nums">
                {overview.financials.pendingDonations} total pending · {overview.financials.terminalFailedExpired} failed/expired
              </p>
            </div>

            <div className="bg-white border border-[#D5DFD8] rounded-xl p-4">
              <p className="text-[11px] font-medium uppercase tracking-wide text-[#145C43]">
                Verified Donations (Confirmed)
              </p>
              <p className="font-mono text-2xl font-semibold text-[#145C43] tabular-nums mt-1">
                ₹{overview.financials.verifiedAmountInr.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-[#525B56] mt-1 tabular-nums">
                {overview.financials.verifiedDonations} verified donation(s)
              </p>
            </div>
          </div>

          {/* Behavioural Funnel Table */}
          <div className="bg-white border border-[#D5DFD8] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#D5DFD8] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#242B27]">
                End-to-End Donor Journey Funnel
              </h2>
              <span className="text-[11px] text-[#525B56]">
                {overview.dateRange.startDate} to {overview.dateRange.endDate}
              </span>
            </div>
            <div className="divide-y divide-[#E8F0E9]">
              {[
                { stage: '1. Site Sessions Observed', count: overview.funnel.sessions },
                { stage: '2. Campaign Interest (View / Click)', count: overview.funnel.campaignInterestSessions },
                { stage: '3. Donate Page Reached', count: overview.funnel.donatePageSessions },
                { stage: '4. Donation Amount Selection Started', count: overview.funnel.formStartedSessions },
                { stage: '5. Dynamic UPI QR Generated', count: overview.funnel.qrGeneratedSessions },
                { stage: '6. QR Actively Viewed (≥5s or Visible)', count: overview.funnel.engagedQrSessions },
                { stage: '7. Returned from UPI App Switch', count: overview.qrEngagementSummary.returnedFromAppSessions },
                { stage: '8. UTR Reference Submitted (Still Pending)', count: overview.funnel.utrSubmittedSessions },
                { stage: '9. Bank / Gateway Verified SUCCESS', count: overview.funnel.verifiedDonations },
              ].map((row) => {
                const maxVal = Math.max(1, overview.funnel.sessions, overview.funnel.qrGeneratedSessions);
                const pct = Math.min(100, Math.round((row.count / maxVal) * 100));
                return (
                  <div key={row.stage} className="px-4 py-2.5 grid grid-cols-12 items-center gap-3 text-xs">
                    <span className="col-span-5 text-[#242B27] font-medium">{row.stage}</span>
                    <div className="col-span-5 h-2 bg-[#E8F0E9] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#145C43] rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="col-span-2 text-right font-mono font-semibold text-[#242B27] tabular-nums">
                      {row.count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Device & Source Splits */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-[#D5DFD8] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#D5DFD8]">
                <h2 className="text-sm font-semibold text-[#242B27]">Traffic Source Breakdown</h2>
              </div>
              <table className="w-full text-xs">
                <thead className="bg-[#F8F6EF] text-[#525B56] text-left">
                  <tr>
                    <th className="px-4 py-2 font-medium">Source</th>
                    <th className="px-3 py-2 font-medium text-right">Sessions</th>
                    <th className="px-3 py-2 font-medium text-right">QR</th>
                    <th className="px-3 py-2 font-medium text-right">UTR</th>
                    <th className="px-4 py-2 font-medium text-right">Verified</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8F0E9]">
                  {overview.sourceBreakdown.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-5 text-center text-[#525B56]">
                        No visitor sessions recorded in this filter window yet.
                      </td>
                    </tr>
                  ) : (
                    overview.sourceBreakdown.map((s) => (
                      <tr key={s.source}>
                        <td className="px-4 py-2.5 font-medium text-[#242B27]">{s.source}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{s.sessions}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{s.qr_sessions}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{s.utr_submitted}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#145C43] tabular-nums">
                          {s.verified}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="bg-white border border-[#D5DFD8] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#D5DFD8]">
                <h2 className="text-sm font-semibold text-[#242B27]">Device Category Performance</h2>
              </div>
              <table className="w-full text-xs">
                <thead className="bg-[#F8F6EF] text-[#525B56] text-left">
                  <tr>
                    <th className="px-4 py-2 font-medium">Device</th>
                    <th className="px-3 py-2 font-medium text-right">Sessions</th>
                    <th className="px-3 py-2 font-medium text-right">QR Opened</th>
                    <th className="px-4 py-2 font-medium text-right">Verified</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8F0E9]">
                  {overview.deviceBreakdown.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-5 text-center text-[#525B56]">
                        No device session records yet.
                      </td>
                    </tr>
                  ) : (
                    overview.deviceBreakdown.map((d) => (
                      <tr key={d.device}>
                        <td className="px-4 py-2.5 font-medium capitalize text-[#242B27]">{d.device}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{d.sessions}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{d.qr_sessions}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#145C43] tabular-nums">
                          {d.verified}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. QR BEHAVIOUR & VISIBILITY */}
      {subTab === 'qr' && qrData && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white border border-[#D5DFD8] rounded-xl p-4">
              <p className="text-[11px] font-medium uppercase text-[#525B56]">Avg QR Foreground Time</p>
              <p className="font-mono text-2xl font-semibold text-[#242B27] tabular-nums mt-1">
                {msToHuman(qrData.metrics?.avg_foreground_ms)}
              </p>
              <p className="text-xs text-[#525B56] mt-1 tabular-nums">
                Avg hidden (app-switch): {msToHuman(qrData.metrics?.avg_hidden_ms)}
              </p>
            </div>
            <div className="bg-white border border-[#D5DFD8] rounded-xl p-4">
              <p className="text-[11px] font-medium uppercase text-[#525B56]">UPI App Returns</p>
              <p className="font-mono text-2xl font-semibold text-[#242B27] tabular-nums mt-1">
                {qrData.metrics?.total_qr_returns ?? 0}
              </p>
              <p className="text-xs text-[#525B56] mt-1 tabular-nums">
                Avg 1st return: {msToHuman(qrData.metrics?.avg_first_return_ms)}
              </p>
            </div>
            <div className="bg-white border border-[#D5DFD8] rounded-xl p-4">
              <p className="text-[11px] font-medium uppercase text-[#525B56]">QR Downloads / Copies</p>
              <p className="font-mono text-2xl font-semibold text-[#242B27] tabular-nums mt-1 tabular-nums">
                {(qrData.metrics?.total_qr_downloads ?? 0) + (qrData.metrics?.total_qr_copies ?? 0)}
              </p>
              <p className="text-xs text-[#525B56] mt-1 tabular-nums">
                {qrData.metrics?.total_qr_downloads ?? 0} saved · {qrData.metrics?.total_qr_copies ?? 0} copied/intent
              </p>
            </div>
            <div className="bg-white border border-[#D5DFD8] rounded-xl p-4">
              <p className="text-[11px] font-medium uppercase text-[#525B56]">Avg QR → UTR Time</p>
              <p className="font-mono text-2xl font-semibold text-[#242B27] tabular-nums mt-1">
                {msToHuman(qrData.metrics?.avg_time_to_utr_ms)}
              </p>
              <p className="text-xs text-[#525B56] mt-1 tabular-nums">
                UTR → Verified: {msToHuman(qrData.metrics?.avg_utr_to_verified_ms)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-[#D5DFD8] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#D5DFD8]">
                <h2 className="text-sm font-semibold text-[#242B27]">
                  QR Behavioural State Distribution
                </h2>
              </div>
              <table className="w-full text-xs">
                <thead className="bg-[#F8F6EF] text-[#525B56] text-left">
                  <tr>
                    <th className="px-4 py-2 font-medium">Behavioural State</th>
                    <th className="px-4 py-2 font-medium text-right">Sessions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8F0E9]">
                  {qrData.stateCounts.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="px-4 py-5 text-center text-[#525B56]">
                        No QR behavioural sessions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    qrData.stateCounts.map((s) => (
                      <tr key={s.state}>
                        <td className="px-4 py-2.5 font-mono text-[#242B27]">{s.state}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">
                          {s.count}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="bg-white border border-[#D5DFD8] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#D5DFD8]">
                <h2 className="text-sm font-semibold text-[#242B27]">
                  Engagement Flag vs Verified Financial Outcome
                </h2>
              </div>
              <table className="w-full text-xs">
                <thead className="bg-[#F8F6EF] text-[#525B56] text-left">
                  <tr>
                    <th className="px-4 py-2 font-medium">Behavioural Segment</th>
                    <th className="px-3 py-2 font-medium text-right">Total</th>
                    <th className="px-3 py-2 font-medium text-right">Pending UTR</th>
                    <th className="px-4 py-2 font-medium text-right">Verified SUCCESS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8F0E9]">
                  {qrData.outcomeComparison.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-5 text-center text-[#525B56]">
                        No comparison rows recorded yet.
                      </td>
                    </tr>
                  ) : (
                    qrData.outcomeComparison.map((row) => (
                      <tr key={row.high_engagement_flag}>
                        <td className="px-4 py-2.5 font-medium text-[#242B27]">
                          {row.high_engagement_flag === 1
                            ? 'High Engagement (≥15s / Return / Copy / UTR)'
                            : 'Standard / Brief QR View'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{row.total}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{row.pending_utr}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#145C43] tabular-nums">
                          {row.verified}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. AMOUNTS, CAMPAIGNS & UX FRICTION INSIGHTS */}
      {subTab === 'campaigns' && campaignsData && amountsData && (
        <div className="space-y-6">
          {/* Actionable Friction & Optimization Insights */}
          <div className="bg-white border border-[#D5DFD8] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#D5DFD8]">
              <h2 className="text-sm font-semibold text-[#242B27]">
                Evidence-Based Friction &amp; Optimisation Insights
              </h2>
            </div>
            <div className="divide-y divide-[#E8F0E9]">
              {campaignsData.insights.map((ins) => (
                <div key={ins.id} className="p-4 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#242B27]">{ins.title}</span>
                    <span className="font-mono text-[#525B56] tabular-nums">
                      n = {ins.sampleSize} · {ins.category}
                    </span>
                  </div>
                  <p className="text-xs text-[#525B56]">{ins.evidence}</p>
                  <p className="text-xs font-medium text-[#145C43]">Action: {ins.recommendation}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#D5DFD8] rounded-xl overflow-x-auto">
            <div className="px-4 py-3 border-b border-[#D5DFD8]">
              <h2 className="text-sm font-semibold text-[#242B27]">Campaign Performance Funnel</h2>
            </div>
            <table className="w-full text-xs">
              <thead className="bg-[#F8F6EF] text-[#525B56] text-left">
                <tr>
                  <th className="px-4 py-2 font-medium">Campaign</th>
                  <th className="px-3 py-2 font-medium text-right">Interest Sessions</th>
                  <th className="px-3 py-2 font-medium text-right">Orders</th>
                  <th className="px-3 py-2 font-medium text-right">Pending UTR</th>
                  <th className="px-3 py-2 font-medium text-right">Verified</th>
                  <th className="px-4 py-2 font-medium text-right">Verified INR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8F0E9]">
                {campaignsData.generalFund && campaignsData.generalFund.total_orders > 0 && (
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-[#242B27]">General Charitable Fund</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">—</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {campaignsData.generalFund.total_orders}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {campaignsData.generalFund.pending_utr_orders}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#145C43] tabular-nums">
                      {campaignsData.generalFund.verified_orders}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#145C43] tabular-nums">
                      ₹{Math.round(campaignsData.generalFund.verified_paise / 100).toLocaleString('en-IN')}
                    </td>
                  </tr>
                )}
                {campaignsData.campaigns.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-2.5 font-medium text-[#242B27]">{c.title}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{c.interest_sessions}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{c.total_orders}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{c.pending_utr_orders}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#145C43] tabular-nums">
                      {c.verified_orders}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#145C43] tabular-nums">
                      ₹{Math.round(c.verified_paise / 100).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white border border-[#D5DFD8] rounded-xl overflow-x-auto">
            <div className="px-4 py-3 border-b border-[#D5DFD8]">
              <h2 className="text-sm font-semibold text-[#242B27]">
                Donation Amount Tiers (Preset vs Custom)
              </h2>
            </div>
            <table className="w-full text-xs">
              <thead className="bg-[#F8F6EF] text-[#525B56] text-left">
                <tr>
                  <th className="px-4 py-2 font-medium">Amount</th>
                  <th className="px-3 py-2 font-medium">Type</th>
                  <th className="px-3 py-2 font-medium text-right">Attempts</th>
                  <th className="px-3 py-2 font-medium text-right">Pending UTR</th>
                  <th className="px-3 py-2 font-medium text-right">Verified</th>
                  <th className="px-4 py-2 font-medium text-right">Conv. Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8F0E9]">
                {amountsData.tiers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-5 text-center text-[#525B56]">
                      No donation amounts recorded in this window.
                    </td>
                  </tr>
                ) : (
                  amountsData.tiers.map((t) => {
                    const rate = t.total_attempts > 0 ? ((t.verified_count / t.total_attempts) * 100).toFixed(1) : '0.0';
                    return (
                      <tr key={t.amount_inr}>
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#242B27] tabular-nums">
                          ₹{t.amount_inr.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-2.5 capitalize text-[#525B56]">{t.tier_type}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{t.total_attempts}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{t.pending_utr_count}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#145C43] tabular-nums">
                          {t.verified_count}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{rate}%</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. PREDICTIVE ENGINE & HISTORICAL READINESS AUDIT */}
      {subTab === 'predictions' && predictionsData && (
        <div className="space-y-6">
          <div
            className={`border rounded-xl p-4 flex items-start gap-3 ${
              predictionsData.audit.isReadyForPrediction
                ? 'bg-[#EAF3EC] border-[#BFD3C4] text-[#145C43]'
                : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
            }`}
          >
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <p className="font-semibold text-sm">
                Readiness Status: {predictionsData.audit.readinessStatus}
              </p>
              <p>{predictionsData.audit.readinessMessage}</p>
              <p className="font-medium pt-1">{predictionsData.note}</p>
            </div>
          </div>

          {/* Historical Dataset Audit Numbers */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white border border-[#D5DFD8] rounded-xl p-4">
              <p className="text-[11px] font-medium uppercase text-[#525B56]">Total Historical Orders</p>
              <p className="font-mono text-2xl font-semibold text-[#242B27] tabular-nums mt-1">
                {predictionsData.audit.totalDonations}
              </p>
              <p className="text-xs text-[#525B56] mt-1 tabular-nums">
                {predictionsData.audit.withBehaviouralEvents} with QR telemetry
              </p>
            </div>
            <div className="bg-white border border-[#D5DFD8] rounded-xl p-4">
              <p className="text-[11px] font-medium uppercase text-[#525B56]">Trainable Labeled Set</p>
              <p className="font-mono text-2xl font-semibold text-[#242B27] tabular-nums mt-1">
                {predictionsData.audit.trainableLabeledCount}
              </p>
              <p className="text-xs text-[#525B56] mt-1 tabular-nums">
                Req: {predictionsData.audit.minimumRequired.labeledTotal}+ terminal rows
              </p>
            </div>
            <div className="bg-white border border-[#D5DFD8] rounded-xl p-4">
              <p className="text-[11px] font-medium uppercase text-[#145C43]">Positive (Verified)</p>
              <p className="font-mono text-2xl font-semibold text-[#145C43] tabular-nums mt-1">
                {predictionsData.audit.verifiedCount}
              </p>
              <p className="text-xs text-[#525B56] mt-1 tabular-nums">
                Req: {predictionsData.audit.minimumRequired.minPositives}+ positives
              </p>
            </div>
            <div className="bg-white border border-[#D5DFD8] rounded-xl p-4">
              <p className="text-[11px] font-medium uppercase text-[#525B56]">Terminal Non-Success</p>
              <p className="font-mono text-2xl font-semibold text-[#242B27] tabular-nums mt-1">
                {predictionsData.audit.failedCancelledExpiredCount}
              </p>
              <p className="text-xs text-[#525B56] mt-1 tabular-nums">
                {predictionsData.audit.pendingUncertainCount} pending excluded safely
              </p>
            </div>
          </div>

          {predictionsData.validationMetrics && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white border border-[#D5DFD8] rounded-xl p-4 space-y-3">
                <h2 className="text-sm font-semibold text-[#242B27]">
                  Chronological Holdout Validation Metrics
                </h2>
                <dl className="divide-y divide-[#E8F0E9] text-xs">
                  {[
                    ['Train / Validation Split', `${predictionsData.validationMetrics.trainCount} / ${predictionsData.validationMetrics.validationCount}`],
                    ['Validation Accuracy', `${(predictionsData.validationMetrics.accuracy * 100).toFixed(1)}%`],
                    ['Precision / Recall', `${(predictionsData.validationMetrics.precision * 100).toFixed(1)}% / ${(predictionsData.validationMetrics.recall * 100).toFixed(1)}%`],
                    ['F1 Score', `${(predictionsData.validationMetrics.f1Score * 100).toFixed(1)}%`],
                    ['False Positive Rate', `${(predictionsData.validationMetrics.falsePositiveRate * 100).toFixed(1)}%`],
                    ['Brier Calibration Score', `${predictionsData.validationMetrics.brierScore}`],
                  ].map(([k, v]) => (
                    <div key={k} className="py-2 flex justify-between">
                      <dt className="text-[#525B56]">{k}</dt>
                      <dd className="font-mono font-semibold text-[#242B27] tabular-nums">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="bg-white border border-[#D5DFD8] rounded-xl p-4 space-y-3">
                <h2 className="text-sm font-semibold text-[#242B27]">Learned Feature Weights</h2>
                <div className="divide-y divide-[#E8F0E9] text-xs">
                  {predictionsData.validationMetrics.topFeatureWeights.map((fw) => (
                    <div key={fw.feature} className="py-2 flex justify-between gap-2">
                      <span className="text-[#242B27]">{fw.label}</span>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          fw.weight > 0 ? 'text-[#145C43]' : fw.weight < 0 ? 'text-[#B91C1C]' : 'text-[#525B56]'
                        }`}
                      >
                        {fw.weight >= 0 ? '+' : ''}
                        {fw.weight}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Scored Sessions Table */}
          <div className="bg-white border border-[#D5DFD8] rounded-xl overflow-x-auto">
            <div className="px-4 py-3 border-b border-[#D5DFD8]">
              <h2 className="text-sm font-semibold text-[#242B27]">
                Session Likelihood &amp; Readiness Records (Never Alters Payment Status)
              </h2>
            </div>
            <table className="w-full text-xs">
              <thead className="bg-[#F8F6EF] text-[#525B56] text-left">
                <tr>
                  <th className="px-4 py-2 font-medium">Ref</th>
                  <th className="px-3 py-2 font-medium text-right">Amount</th>
                  <th className="px-3 py-2 font-medium">Behavioural State</th>
                  <th className="px-3 py-2 font-medium">Financial State</th>
                  <th className="px-3 py-2 font-medium text-right">Likelihood</th>
                  <th className="px-4 py-2 font-medium">Band</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8F0E9]">
                {predictionsData.recentPredictions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-5 text-center text-[#525B56]">
                      No donation sessions scored yet.
                    </td>
                  </tr>
                ) : (
                  predictionsData.recentPredictions.map((p) => (
                    <tr key={p.donation_session_id}>
                      <td className="px-4 py-2.5 font-mono text-[#145C43]">{p.donation_session_id}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {p.amount_paise ? `₹${Math.round(p.amount_paise / 100)}` : '—'}
                      </td>
                      <td className="px-3 py-2.5 font-mono">{p.behavioural_state || '—'}</td>
                      <td className="px-3 py-2.5 font-mono">{p.financial_payment_state || '—'}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {p.estimated_probability !== null
                          ? `${Math.round(p.estimated_probability * 100)}%`
                          : 'N/A'}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[#525B56]">{p.likelihood_band}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. SESSION EXPLORER & CHRONOLOGICAL JOURNEY DRAWER */}
      {subTab === 'sessions' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#D5DFD8] rounded-xl p-3.5 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#525B56] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={sessionQuery}
                onChange={(e) => setSessionQuery(e.target.value)}
                placeholder="Search by receipt ref (SF-...), campaign slug, or UTM campaign..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#D5DFD8] rounded-lg"
              />
            </div>
            <select
              value={sessionStateFilter}
              onChange={(e) => setSessionStateFilter(e.target.value)}
              className="border border-[#D5DFD8] rounded-lg px-2.5 py-1.5 text-xs bg-white"
            >
              <option value="all">All Behavioural States</option>
              {[
                'CREATED',
                'FORM_STARTED',
                'QR_GENERATED',
                'QR_VIEWING',
                'QR_HIDDEN',
                'QR_RETURNED',
                'AWAITING_VERIFICATION',
                'VERIFIED',
                'EXPIRED',
                'POSSIBLY_ABANDONED',
                'ABANDONED',
                'REJECTED',
              ].map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void loadCurrentTab()}
              className="px-3 py-1.5 rounded-lg bg-[#145C43] text-white text-xs font-medium cursor-pointer"
            >
              Search
            </button>
          </div>

          <div className="bg-white border border-[#D5DFD8] rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F8F6EF] text-[#525B56] text-left">
                <tr>
                  <th className="px-4 py-2 font-medium">Donation Ref</th>
                  <th className="px-3 py-2 font-medium text-right">Amount</th>
                  <th className="px-3 py-2 font-medium">Source / Device</th>
                  <th className="px-3 py-2 font-medium">Behavioural State</th>
                  <th className="px-3 py-2 font-medium">Financial State</th>
                  <th className="px-3 py-2 font-medium text-right">QR FG</th>
                  <th className="px-3 py-2 font-medium text-right">Returns</th>
                  <th className="px-4 py-2 font-medium text-right">Journey</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8F0E9]">
                {!sessionsData || sessionsData.sessions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-6 text-center text-[#525B56]">
                      No matching behavioural sessions found.
                    </td>
                  </tr>
                ) : (
                  sessionsData.sessions.map((s) => (
                    <tr key={s.donation_session_id} className="hover:bg-[#F8F6EF]">
                      <td className="px-4 py-2.5 font-mono font-medium text-[#145C43]">
                        {s.donation_session_id}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        ₹{Math.round(s.amount_paise / 100)}
                      </td>
                      <td className="px-3 py-2.5 text-[#525B56]">
                        {s.attribution_source} · {s.device_category}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[#242B27]">{s.behavioural_state}</td>
                      <td className="px-3 py-2.5 font-mono text-[#242B27]">
                        {s.financial_payment_state || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {msToHuman(s.foreground_qr_ms)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {s.qr_return_count}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void openSessionJourney(s.donation_session_id)}
                          className="inline-flex items-center gap-1 text-[#145C43] font-semibold hover:underline cursor-pointer"
                        >
                          <span>Inspect</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. META INTEGRATION, CAPI, MARKETING SYNC & ATTRIBUTION */}
      {subTab === 'meta' && metaData && (
        <div className="space-y-6">
          {/* Honest Integration Status */}
          <div className="bg-white border border-[#D5DFD8] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#145C43]" />
                <h2 className="text-sm font-semibold text-[#242B27]">
                  Meta Integration Status: {metaData.status.capabilities.honestStatusLabel}
                </h2>
              </div>
              <span className="font-mono text-xs text-[#525B56]">
                Pixel {metaData.status.pixelId} · {metaData.status.graphApiVersion} · Event:{' '}
                {metaData.status.primaryConversionEvent}
              </span>
            </div>
            <p className="text-xs text-[#525B56]">{metaData.status.capabilities.honestDetail}</p>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[#E8F0E9] text-xs">
              <div>
                <p className="text-[#525B56]">CAPI Server Token</p>
                <p className="font-mono font-semibold text-[#242B27]">
                  {metaData.status.capiTokenConfigured ? 'Configured' : 'Not Configured'}
                </p>
              </div>
              <div>
                <p className="text-[#525B56]">CAPI Delivered / Failed</p>
                <p className="font-mono font-semibold text-[#242B27] tabular-nums">
                  {metaData.status.capiDeliverySummary.sent} sent ·{' '}
                  {metaData.status.capiDeliverySummary.failed} failed ·{' '}
                  {metaData.status.capiDeliverySummary.skippedUnconfigured} skipped
                </p>
              </div>
              <div>
                <p className="text-[#525B56]">Marketing API Account</p>
                <p className="font-mono font-semibold text-[#242B27]">
                  {metaData.status.marketingTokenConfigured
                    ? metaData.status.adAccountIdNormalized
                    : 'Not Configured'}
                </p>
              </div>
              <div>
                <p className="text-[#525B56]">Idempotency Store</p>
                <p className="font-mono font-semibold text-[#242B27]">
                  {metaData.status.persistenceStatus.backend}
                </p>
              </div>
            </div>
          </div>

          {/* Persistence Architecture Caveat */}
          <div className="bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] rounded-xl p-4 flex items-start gap-3 text-xs">
            <Database className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Serverless Persistence Architecture Notice</p>
              <p className="mt-0.5">{metaData.status.persistenceStatus.architectureWarning}</p>
            </div>
          </div>

          {metaFeedback && (
            <div className="bg-[#EAF3EC] border border-[#BFD3C4] text-[#145C43] rounded-xl px-4 py-3 text-xs font-medium">
              {metaFeedback}
            </div>
          )}

          {/* Sync & Manual Import Controls (Super Admin) */}
          {isSuperAdmin && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white border border-[#D5DFD8] rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-semibold text-[#242B27]">
                  Meta Marketing API Read-Only Sync
                </h3>
                <p className="text-xs text-[#525B56]">
                  Pulls adset/campaign impressions, clicks, spend, and Meta-reported conversions when Marketing API credentials and Ad Account ID are configured on the server.
                </p>
                <button
                  type="button"
                  disabled={metaSyncing}
                  onClick={() => void handleMetaSync()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#145C43] hover:bg-[#0F4733] text-white text-xs font-medium cursor-pointer"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>{metaSyncing ? 'Syncing Insights...' : 'Sync Last 30 Days from Meta API'}</span>
                </button>
              </div>

              <form
                onSubmit={handleManualImport}
                className="bg-white border border-[#D5DFD8] rounded-xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#242B27]">
                    Manual Meta Campaign Report Import
                  </h3>
                  <select
                    value={manualFormat}
                    onChange={(e) => setManualFormat(e.target.value === 'json' ? 'json' : 'csv')}
                    className="border border-[#D5DFD8] rounded-md px-2 py-1 text-xs"
                  >
                    <option value="csv">CSV</option>
                    <option value="json">JSON Array</option>
                  </select>
                </div>
                <textarea
                  rows={4}
                  value={manualPayload}
                  onChange={(e) => setManualPayload(e.target.value)}
                  className="w-full border border-[#D5DFD8] rounded-lg p-2 font-mono text-[11px]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#145C43] text-[#145C43] hover:bg-[#EAF3EC] text-xs font-semibold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import as Manual Report</span>
                </button>
              </form>
            </div>
          )}

          {/* Two-Way Attribution Comparison */}
          <div className="bg-white border border-[#D5DFD8] rounded-xl overflow-x-auto">
            <div className="px-4 py-3 border-b border-[#D5DFD8]">
              <h2 className="text-sm font-semibold text-[#242B27]">
                Two-Way Attribution Comparison (Meta Reported vs First-Party Bank Verified)
              </h2>
            </div>
            <table className="w-full text-xs">
              <thead className="bg-[#F8F6EF] text-[#525B56] text-left">
                <tr>
                  <th className="px-4 py-2 font-medium">Campaign / Source</th>
                  <th className="px-3 py-2 font-medium">Source Tag</th>
                  <th className="px-3 py-2 font-medium text-right">Meta Spend</th>
                  <th className="px-3 py-2 font-medium text-right">Meta Reported</th>
                  <th className="px-3 py-2 font-medium text-right">1P Sessions / QR</th>
                  <th className="px-4 py-2 font-medium text-right">Verified DB</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8F0E9]">
                {metaData.comparison.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-5 text-center text-[#525B56]">
                      No attributed campaigns or Meta reporting imports yet.
                    </td>
                  </tr>
                ) : (
                  metaData.comparison.map((row) => (
                    <tr key={`${row.campaignKey}-${row.sourceType}`}>
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-[#242B27]">{row.campaignKey}</p>
                        <p className="text-[11px] text-[#525B56]">{row.attributedGapNotice}</p>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[#525B56]">{row.sourceType}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        ₹{row.metaSpendInr.toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {row.metaReportedDonations} (₹{row.metaReportedValueInr})
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {row.firstPartySessions} / {row.qrGeneratedSessions}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#145C43] tabular-nums">
                        {row.verifiedDonations} (₹{row.verifiedRevenueInr.toLocaleString('en-IN')})
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {isSuperAdmin && (
            <div className="bg-white border border-[#D5DFD8] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-semibold text-[#242B27]">Analytics Data Retention Control</p>
                <p className="text-[#525B56]">
                  Purge raw behavioural events older than retention window (never deletes financial donation records).
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={7}
                  max={730}
                  value={retentionDays}
                  onChange={(e) => setRetentionDays(e.target.value)}
                  className="w-20 border border-[#D5DFD8] rounded-md px-2 py-1.5 font-mono text-xs"
                />
                <span className="text-[#525B56]">days</span>
                <button
                  type="button"
                  onClick={() => void handleRetentionCleanup()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] font-medium cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Run Cleanup</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 7. SANWARIYA DONOR INTELLIGENCE ASSISTANT */}
      {subTab === 'assistant' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#D5DFD8] rounded-xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <Bot className="w-5 h-5 text-[#145C43] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-[#242B27]">
                  SANWARIYA DONOR INTELLIGENCE ASSISTANT
                </h2>
                <p className="text-xs text-[#525B56] mt-0.5">
                  Strict read-only query engine backed solely by parameterized database queries. Zero raw PII exposure, zero metric fabrication.
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAskAssistant();
              }}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <input
                type="text"
                value={assistantQuestion}
                onChange={(e) => setAssistantQuestion(e.target.value)}
                placeholder="Ask about QR drop-offs, campaign completion, Meta vs direct, UTR timing, amounts, or look up SF-..."
                className="flex-1 border border-[#D5DFD8] rounded-lg px-3.5 py-2 text-xs text-[#242B27]"
              />
              <button
                type="submit"
                disabled={assistantLoading}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#145C43] hover:bg-[#0F4733] text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{assistantLoading ? 'Querying...' : 'Ask Assistant'}</span>
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void handleAskAssistant(q)}
                  className="text-left px-2.5 py-1.5 rounded-lg border border-[#D5DFD8] bg-[#F8F6EF] hover:border-[#145C43] text-[11px] text-[#242B27] cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {assistantResult && (
            <div className="bg-white border border-[#D5DFD8] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8F0E9] pb-3 text-xs">
                <span className="font-mono font-semibold text-[#145C43]">
                  Intent: {assistantResult.intent}
                </span>
                <span className="font-mono text-[#525B56] tabular-nums">
                  Sample size: {assistantResult.sampleSize} · Range: {assistantResult.dateRange.label}
                </span>
              </div>

              <p className="text-sm text-[#242B27] leading-relaxed font-medium">
                {assistantResult.answer}
              </p>

              {assistantResult.metrics.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                  {assistantResult.metrics.map((m) => (
                    <div
                      key={m.label}
                      className="border border-[#E8F0E9] bg-[#F8F6EF] rounded-lg px-3 py-2"
                    >
                      <p className="text-[11px] text-[#525B56]">{m.label}</p>
                      <p className="font-mono text-sm font-semibold text-[#242B27] tabular-nums mt-0.5">
                        {m.value}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 border-t border-[#E8F0E9] text-[11px] text-[#525B56] space-y-1">
                <p>Data Source: {assistantResult.dataSource}</p>
                {assistantResult.caveats.map((c, idx) => (
                  <p key={idx}>Note: {c}</p>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Session Journey Timeline Modal / Drawer */}
      {(selectedJourney || loadingJourney) && (
        <div
          className="fixed inset-0 z-50 bg-[#0B2E21]/45 flex justify-end"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl bg-white h-full overflow-y-auto border-l border-[#D5DFD8] p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-[#D5DFD8] pb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase text-[#145C43]">
                  Chronological Session Journey
                </p>
                <h3 className="font-mono text-base font-semibold text-[#242B27]">
                  {String(
                    selectedJourney?.session?.donation_session_id ||
                      selectedJourney?.donation?.receipt_number ||
                      'Loading...'
                  )}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedJourney(null)}
                className="p-2 rounded-lg border border-[#D5DFD8] text-[#525B56] hover:text-[#242B27] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loadingJourney ? (
              <p className="text-xs text-[#525B56]">Loading event timeline...</p>
            ) : selectedJourney ? (
              <div className="space-y-5">
                {selectedJourney.session && (
                  <dl className="grid grid-cols-2 gap-2.5 bg-[#F8F6EF] border border-[#D5DFD8] rounded-xl p-3.5 text-xs">
                    <div>
                      <dt className="text-[#525B56]">Behavioural State</dt>
                      <dd className="font-mono font-semibold text-[#242B27]">
                        {String(selectedJourney.session.behavioural_state)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#525B56]">Financial State</dt>
                      <dd className="font-mono font-semibold text-[#145C43]">
                        {String(selectedJourney.donation?.payment_state || 'UNLINKED')}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#525B56]">QR Foreground / Hidden</dt>
                      <dd className="font-mono tabular-nums">
                        {msToHuman(Number(selectedJourney.session.foreground_qr_ms || 0))} /{' '}
                        {msToHuman(Number(selectedJourney.session.hidden_qr_ms || 0))}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#525B56]">Source / Device</dt>
                      <dd className="font-mono">
                        {String(selectedJourney.session.attribution_source)} ·{' '}
                        {String(selectedJourney.session.device_category)}
                      </dd>
                    </div>
                  </dl>
                )}

                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#525B56]">
                    Merged Event, Audit &amp; CAPI Timeline ({selectedJourney.timeline.length})
                  </h4>
                  <div className="divide-y divide-[#E8F0E9] border border-[#D5DFD8] rounded-xl">
                    {selectedJourney.timeline.length === 0 ? (
                      <p className="p-4 text-xs text-[#525B56]">No timeline entries recorded.</p>
                    ) : (
                      selectedJourney.timeline.map((item, idx) => (
                        <div key={idx} className="p-3 text-xs space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-[#242B27]">
                              {item.eventName}
                            </span>
                            <span className="font-mono text-[11px] text-[#525B56] tabular-nums">
                              {new Date(item.timestamp).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-[#525B56]">
                            [{item.source}] {item.detail}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
