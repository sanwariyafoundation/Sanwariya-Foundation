import type express from 'express';
import {
  getSessionJourneyTimeline,
  runAnalyticsRetentionCleanup,
} from '../analyticsService.ts';
import { db } from '../db.ts';
import {
  getMetaAttributionAndOptimisation,
  getMetaIntegrationFullStatus,
  importManualMetaCampaignReport,
  syncMetaMarketingInsights,
} from '../metaMarketingService.ts';
import { answerDonorIntelligenceQuestion } from '../nlAssistant.ts';
import { evaluateAndScoreBehaviourSessions } from '../predictionEngine.ts';
import { logAudit } from '../queries.ts';
import { getClientIp } from '../security.ts';

type AdminMiddleware = express.RequestHandler;
type PermissionMiddlewareFactory = (perm: string) => express.RequestHandler;

interface AdminAuthContext {
  adminUser?: {
    id: number;
    email: string;
    fullName: string;
    permissions: string[];
  };
}

function resolveDateFilters(query: express.Request['query']): {
  startDate: string;
  endDate: string;
  campaign: string;
  device: string;
  source: string;
} {
  const today = new Date().toISOString().slice(0, 10);
  const startRaw = String(query.startDate || '').trim();
  const endRaw = String(query.endDate || '').trim();
  const startDate = /^\d{4}-\d{2}-\d{2}$/.test(startRaw) ? startRaw : '2020-01-01';
  const endDate = /^\d{4}-\d{2}-\d{2}$/.test(endRaw) ? endRaw : today;
  const campaign = String(query.campaign || '').trim();
  const device = String(query.device || '').trim();
  const source = String(query.source || '').trim();
  return { startDate, endDate, campaign, device, source };
}

export function registerIntelligenceAdminRoutes(
  router: express.Router,
  requireAdmin: AdminMiddleware,
  requirePermission: PermissionMiddlewareFactory
): void {
  // 1. Overview KPIs, Funnel & Trends
  router.get('/intelligence/overview', requireAdmin, (req, res) => {
    const { startDate, endDate, device, source } = resolveDateFilters(req.query);

    const sessionFilters: string[] = [
      'substr(s.created_at, 1, 10) >= ?',
      'substr(s.created_at, 1, 10) <= ?',
    ];
    const sessionArgs: unknown[] = [startDate, endDate];
    if (device && device !== 'all') {
      sessionFilters.push('s.device_category = ?');
      sessionArgs.push(device);
    }
    if (source && source !== 'all') {
      sessionFilters.push('s.referrer_category = ?');
      sessionArgs.push(source);
    }
    const sesWhere = sessionFilters.join(' AND ');

    const visitorCounts = db
      .prepare(
        `
        SELECT
          COUNT(DISTINCT s.visitor_id) AS total_visitors,
          COUNT(DISTINCT s.session_id) AS total_sessions,
          SUM(CASE WHEN s.is_returning = 1 THEN 1 ELSE 0 END) AS returning_sessions
        FROM analytics_sessions s
        WHERE ${sesWhere}
      `
      )
      .get(...sessionArgs) as {
      total_visitors: number;
      total_sessions: number;
      returning_sessions: number | null;
    };

    const eventFunnel = db
      .prepare(
        `
        SELECT
          COUNT(DISTINCT CASE WHEN e.event_name IN ('campaign_list_view', 'campaign_detail_view', 'campaign_card_click') THEN e.session_id END) AS campaign_interest_sessions,
          COUNT(DISTINCT CASE WHEN e.event_name = 'donate_page_view' THEN e.session_id END) AS donate_page_sessions,
          COUNT(DISTINCT CASE WHEN e.event_name = 'donation_form_started' THEN e.session_id END) AS form_started_sessions
        FROM analytics_events e
        JOIN analytics_sessions s ON s.session_id = e.session_id
        WHERE ${sesWhere}
      `
      )
      .get(...sessionArgs) as {
      campaign_interest_sessions: number;
      donate_page_sessions: number;
      form_started_sessions: number;
    };

    const qrSummary = db
      .prepare(
        `
        SELECT
          COUNT(*) AS total_qr_sessions,
          SUM(CASE WHEN foreground_qr_ms >= 5000 OR visible_intervals_count > 0 THEN 1 ELSE 0 END) AS engaged_qr_sessions,
          SUM(CASE WHEN high_engagement_flag = 1 THEN 1 ELSE 0 END) AS high_engagement_sessions,
          SUM(CASE WHEN utr_submitted_at != '' THEN 1 ELSE 0 END) AS utr_submitted_sessions,
          SUM(CASE WHEN qr_return_count > 0 THEN 1 ELSE 0 END) AS returned_from_app_sessions,
          AVG(CASE WHEN foreground_qr_ms > 0 THEN foreground_qr_ms ELSE NULL END) AS avg_fg_ms
        FROM donation_behaviour_sessions
        WHERE substr(created_at, 1, 10) >= ? AND substr(created_at, 1, 10) <= ?
          ${device && device !== 'all' ? 'AND device_category = ?' : ''}
          ${source && source !== 'all' ? 'AND attribution_source = ?' : ''}
      `
      )
      .get(
        startDate,
        endDate,
        ...(device && device !== 'all' ? [device] : []),
        ...(source && source !== 'all' ? [source] : [])
      ) as {
      total_qr_sessions: number;
      engaged_qr_sessions: number | null;
      high_engagement_sessions: number | null;
      utr_submitted_sessions: number | null;
      returned_from_app_sessions: number | null;
      avg_fg_ms: number | null;
    };

    const donationTotals = db
      .prepare(
        `
        SELECT
          COUNT(*) AS total_donations,
          SUM(CASE WHEN status = 'verified' AND payment_state = 'SUCCESS' THEN 1 ELSE 0 END) AS verified_donations,
          SUM(CASE WHEN status = 'pending' AND payment_state IN ('INITIATED', 'PENDING', 'PROCESSING') THEN 1 ELSE 0 END) AS pending_donations,
          SUM(CASE WHEN utr_number != '' AND status != 'verified' THEN 1 ELSE 0 END) AS awaiting_utr_review,
          SUM(CASE WHEN status = 'failed' OR payment_state IN ('FAILED', 'CANCELLED', 'EXPIRED') THEN 1 ELSE 0 END) AS terminal_failed_expired,
          COALESCE(SUM(CASE WHEN status = 'verified' AND payment_state = 'SUCCESS' THEN amount_paise ELSE 0 END), 0) AS verified_paise
        FROM donations
        WHERE substr(created_at, 1, 10) >= ? AND substr(created_at, 1, 10) <= ?
      `
      )
      .get(startDate, endDate) as {
      total_donations: number;
      verified_donations: number | null;
      pending_donations: number | null;
      awaiting_utr_review: number | null;
      terminal_failed_expired: number | null;
      verified_paise: number;
    };

    const deviceBreakdown = db
      .prepare(
        `
        SELECT
          COALESCE(NULLIF(s.device_category, ''), 'unknown') AS device,
          COUNT(DISTINCT s.session_id) AS sessions,
          COUNT(DISTINCT bs.donation_session_id) AS qr_sessions,
          SUM(CASE WHEN d.status = 'verified' AND d.payment_state = 'SUCCESS' THEN 1 ELSE 0 END) AS verified
        FROM analytics_sessions s
        LEFT JOIN donation_behaviour_sessions bs ON bs.session_id = s.session_id
        LEFT JOIN donations d ON d.id = bs.donation_id
        WHERE substr(s.created_at, 1, 10) >= ? AND substr(s.created_at, 1, 10) <= ?
        GROUP BY device
        ORDER BY sessions DESC
      `
      )
      .all(startDate, endDate);

    const sourceBreakdown = db
      .prepare(
        `
        SELECT
          COALESCE(NULLIF(s.referrer_category, ''), 'direct') AS source,
          COUNT(DISTINCT s.session_id) AS sessions,
          COUNT(DISTINCT bs.donation_session_id) AS qr_sessions,
          SUM(CASE WHEN bs.utr_submitted_at != '' THEN 1 ELSE 0 END) AS utr_submitted,
          SUM(CASE WHEN d.status = 'verified' AND d.payment_state = 'SUCCESS' THEN 1 ELSE 0 END) AS verified,
          COALESCE(SUM(CASE WHEN d.status = 'verified' AND d.payment_state = 'SUCCESS' THEN d.amount_paise ELSE 0 END), 0) AS verified_paise
        FROM analytics_sessions s
        LEFT JOIN donation_behaviour_sessions bs ON bs.session_id = s.session_id
        LEFT JOIN donations d ON d.id = bs.donation_id
        WHERE substr(s.created_at, 1, 10) >= ? AND substr(s.created_at, 1, 10) <= ?
        GROUP BY source
        ORDER BY sessions DESC
      `
      )
      .all(startDate, endDate);

    const dailyTrend = db
      .prepare(
        `
        SELECT
          substr(d.created_at, 1, 10) AS day,
          COUNT(*) AS total_orders,
          SUM(CASE WHEN d.status = 'verified' AND d.payment_state = 'SUCCESS' THEN 1 ELSE 0 END) AS verified_orders,
          COALESCE(SUM(CASE WHEN d.status = 'verified' AND d.payment_state = 'SUCCESS' THEN d.amount_paise ELSE 0 END), 0) AS verified_paise
        FROM donations d
        WHERE substr(d.created_at, 1, 10) >= ? AND substr(d.created_at, 1, 10) <= ?
        GROUP BY day
        ORDER BY day ASC
        LIMIT 60
      `
      )
      .all(startDate, endDate);

    res.json({
      dateRange: { startDate, endDate },
      visitors: {
        totalVisitors: Number(visitorCounts?.total_visitors || 0),
        totalSessions: Number(visitorCounts?.total_sessions || 0),
        returningSessions: Number(visitorCounts?.returning_sessions || 0),
      },
      funnel: {
        sessions: Number(visitorCounts?.total_sessions || 0),
        campaignInterestSessions: Number(eventFunnel?.campaign_interest_sessions || 0),
        donatePageSessions: Number(eventFunnel?.donate_page_sessions || 0),
        formStartedSessions: Number(eventFunnel?.form_started_sessions || 0),
        qrGeneratedSessions: Math.max(
          Number(qrSummary?.total_qr_sessions || 0),
          Number(donationTotals?.total_donations || 0)
        ),
        engagedQrSessions: Number(qrSummary?.engaged_qr_sessions || 0),
        highEngagementSessions: Number(qrSummary?.high_engagement_sessions || 0),
        utrSubmittedSessions: Number(qrSummary?.utr_submitted_sessions || 0),
        verifiedDonations: Number(donationTotals?.verified_donations || 0),
      },
      financials: {
        totalOrders: Number(donationTotals?.total_donations || 0),
        verifiedDonations: Number(donationTotals?.verified_donations || 0),
        pendingDonations: Number(donationTotals?.pending_donations || 0),
        awaitingUtrReview: Number(donationTotals?.awaiting_utr_review || 0),
        terminalFailedExpired: Number(donationTotals?.terminal_failed_expired || 0),
        verifiedAmountInr: Math.round((Number(donationTotals?.verified_paise || 0) / 100) * 100) / 100,
      },
      qrEngagementSummary: {
        avgForegroundSeconds: qrSummary?.avg_fg_ms ? Math.round(qrSummary.avg_fg_ms / 1000) : 0,
        returnedFromAppSessions: Number(qrSummary?.returned_from_app_sessions || 0),
      },
      deviceBreakdown,
      sourceBreakdown,
      dailyTrend,
    });
  });

  // 2. QR Visibility & Behavioural Breakdown
  router.get('/intelligence/qr-behaviour', requireAdmin, (req, res) => {
    const { startDate, endDate } = resolveDateFilters(req.query);

    const stateCounts = db
      .prepare(
        `
        SELECT behavioural_state AS state, COUNT(*) AS count
        FROM donation_behaviour_sessions
        WHERE substr(created_at, 1, 10) >= ? AND substr(created_at, 1, 10) <= ?
        GROUP BY behavioural_state
        ORDER BY count DESC
      `
      )
      .all(startDate, endDate);

    const metrics = db
      .prepare(
        `
        SELECT
          COUNT(*) AS total_sessions,
          SUM(qr_open_count) AS total_qr_opens,
          SUM(qr_return_count) AS total_qr_returns,
          SUM(qr_refresh_count) AS total_qr_refreshes,
          SUM(qr_copy_count) AS total_qr_copies,
          SUM(qr_download_count) AS total_qr_downloads,
          SUM(instructions_open_count) AS total_instructions_opens,
          SUM(visibility_change_count) AS total_visibility_switches,
          AVG(foreground_qr_ms) AS avg_foreground_ms,
          AVG(hidden_qr_ms) AS avg_hidden_ms,
          AVG(first_return_after_ms) AS avg_first_return_ms,
          AVG(time_to_utr_ms) AS avg_time_to_utr_ms,
          AVG(time_utr_to_verified_ms) AS avg_utr_to_verified_ms,
          SUM(CASE WHEN high_engagement_flag = 1 THEN 1 ELSE 0 END) AS high_engagement_count,
          SUM(CASE WHEN utr_submitted_at != '' THEN 1 ELSE 0 END) AS utr_submitted_count
        FROM donation_behaviour_sessions
        WHERE substr(created_at, 1, 10) >= ? AND substr(created_at, 1, 10) <= ?
      `
      )
      .get(startDate, endDate);

    const outcomeComparison = db
      .prepare(
        `
        SELECT
          bs.high_engagement_flag,
          COUNT(*) AS total,
          SUM(CASE WHEN d.status = 'verified' AND d.payment_state = 'SUCCESS' THEN 1 ELSE 0 END) AS verified,
          SUM(CASE WHEN bs.utr_submitted_at != '' AND COALESCE(d.status, 'pending') != 'verified' THEN 1 ELSE 0 END) AS pending_utr,
          SUM(CASE WHEN bs.behavioural_state IN ('EXPIRED', 'ABANDONED', 'POSSIBLY_ABANDONED', 'REJECTED') THEN 1 ELSE 0 END) AS dropped_or_expired
        FROM donation_behaviour_sessions bs
        LEFT JOIN donations d ON d.id = bs.donation_id
        WHERE substr(bs.created_at, 1, 10) >= ? AND substr(bs.created_at, 1, 10) <= ?
        GROUP BY bs.high_engagement_flag
      `
      )
      .all(startDate, endDate);

    res.json({
      dateRange: { startDate, endDate },
      stateCounts,
      metrics,
      outcomeComparison,
    });
  });

  // 3. Donation Amounts & Preset vs Custom Intelligence
  router.get('/intelligence/amounts', requireAdmin, (req, res) => {
    const { startDate, endDate } = resolveDateFilters(req.query);

    const tiers = db
      .prepare(
        `
        SELECT
          CAST(ROUND(d.amount_paise / 100.0) AS INTEGER) AS amount_inr,
          CASE WHEN ROUND(d.amount_paise / 100.0) IN (101, 251, 501, 1100, 2500, 5000) THEN 'preset' ELSE 'custom' END AS tier_type,
          COUNT(*) AS total_attempts,
          SUM(CASE WHEN d.status = 'verified' AND d.payment_state = 'SUCCESS' THEN 1 ELSE 0 END) AS verified_count,
          SUM(CASE WHEN d.utr_number != '' AND d.status != 'verified' THEN 1 ELSE 0 END) AS pending_utr_count,
          SUM(CASE WHEN d.status = 'failed' OR d.payment_state IN ('FAILED', 'CANCELLED', 'EXPIRED') THEN 1 ELSE 0 END) AS failed_expired_count,
          COALESCE(SUM(CASE WHEN d.status = 'verified' AND d.payment_state = 'SUCCESS' THEN d.amount_paise ELSE 0 END), 0) AS verified_paise
        FROM donations d
        WHERE substr(d.created_at, 1, 10) >= ? AND substr(d.created_at, 1, 10) <= ?
        GROUP BY amount_inr
        ORDER BY total_attempts DESC, amount_inr ASC
      `
      )
      .all(startDate, endDate);

    const selectionEvents = db
      .prepare(
        `
        SELECT
          donation_amount_inr AS amount_inr,
          COUNT(*) AS selection_clicks
        FROM analytics_events
        WHERE event_name IN ('donation_amount_selected', 'custom_amount_entered')
          AND donation_amount_inr IS NOT NULL
          AND substr(event_timestamp, 1, 10) >= ? AND substr(event_timestamp, 1, 10) <= ?
        GROUP BY donation_amount_inr
        ORDER BY selection_clicks DESC
      `
      )
      .all(startDate, endDate);

    res.json({ dateRange: { startDate, endDate }, tiers, selectionEvents });
  });

  // 4. Campaign Performance & Friction Insights
  router.get('/intelligence/campaigns', requireAdmin, (req, res) => {
    const { startDate, endDate } = resolveDateFilters(req.query);

    const campaigns = db
      .prepare(
        `
        SELECT
          c.id,
          c.slug,
          c.title,
          COUNT(DISTINCT CASE WHEN e.event_name IN ('campaign_detail_view', 'campaign_card_click', 'campaign_donate_click') THEN e.session_id END) AS interest_sessions,
          COUNT(DISTINCT d.id) AS total_orders,
          SUM(CASE WHEN d.status = 'verified' AND d.payment_state = 'SUCCESS' THEN 1 ELSE 0 END) AS verified_orders,
          SUM(CASE WHEN d.utr_number != '' AND d.status != 'verified' THEN 1 ELSE 0 END) AS pending_utr_orders,
          SUM(CASE WHEN d.status = 'failed' OR d.payment_state IN ('FAILED', 'CANCELLED', 'EXPIRED') THEN 1 ELSE 0 END) AS failed_expired_orders,
          COALESCE(SUM(CASE WHEN d.status = 'verified' AND d.payment_state = 'SUCCESS' THEN d.amount_paise ELSE 0 END), 0) AS verified_paise
        FROM campaigns c
        LEFT JOIN analytics_events e ON e.campaign_id = c.id
          AND substr(e.event_timestamp, 1, 10) >= ? AND substr(e.event_timestamp, 1, 10) <= ?
        LEFT JOIN donations d ON d.campaign_id = c.id
          AND substr(d.created_at, 1, 10) >= ? AND substr(d.created_at, 1, 10) <= ?
        GROUP BY c.id
        ORDER BY total_orders DESC, interest_sessions DESC
      `
      )
      .all(startDate, endDate, startDate, endDate);

    const generalFund = db
      .prepare(
        `
        SELECT
          COUNT(*) AS total_orders,
          SUM(CASE WHEN status = 'verified' AND payment_state = 'SUCCESS' THEN 1 ELSE 0 END) AS verified_orders,
          SUM(CASE WHEN utr_number != '' AND status != 'verified' THEN 1 ELSE 0 END) AS pending_utr_orders,
          SUM(CASE WHEN status = 'failed' OR payment_state IN ('FAILED', 'CANCELLED', 'EXPIRED') THEN 1 ELSE 0 END) AS failed_expired_orders,
          COALESCE(SUM(CASE WHEN status = 'verified' AND payment_state = 'SUCCESS' THEN amount_paise ELSE 0 END), 0) AS verified_paise
        FROM donations
        WHERE campaign_id IS NULL
          AND substr(created_at, 1, 10) >= ? AND substr(created_at, 1, 10) <= ?
      `
      )
      .get(startDate, endDate);

    const metaAndInsights = getMetaAttributionAndOptimisation({ startDate, endDate });

    res.json({
      dateRange: { startDate, endDate },
      campaigns,
      generalFund,
      insights: metaAndInsights.insights,
    });
  });

  // 5. Historical Readiness Audit & Predictive Likelihood Engine
  router.get('/intelligence/predictions', requireAdmin, (_req, res) => {
    const result = evaluateAndScoreBehaviourSessions();
    const recentPredictions = db
      .prepare(
        `
        SELECT p.*, bs.amount_paise, bs.behavioural_state, bs.foreground_qr_ms, bs.qr_return_count,
               bs.high_engagement_flag, d.status AS financial_status, d.payment_state AS financial_payment_state
        FROM donation_behaviour_predictions p
        LEFT JOIN donation_behaviour_sessions bs ON bs.donation_session_id = p.donation_session_id
        LEFT JOIN donations d ON d.receipt_number = p.donation_session_id
        ORDER BY p.predicted_at DESC, p.id DESC
        LIMIT 50
      `
      )
      .all();

    res.json({ ...result, recentPredictions });
  });

  // 6. Searchable Donation Behaviour Sessions + Individual Session Journey Timeline
  router.get('/intelligence/sessions', requireAdmin, (req, res) => {
    const q = String(req.query.q || '').trim();
    const stateFilter = String(req.query.state || '').trim();
    const limit = Math.min(100, Math.max(10, Number(req.query.limit || 50)));

    const whereClauses: string[] = ['1=1'];
    const args: unknown[] = [];
    if (q) {
      whereClauses.push('(bs.donation_session_id LIKE ? OR bs.campaign_slug LIKE ? OR bs.utm_campaign LIKE ?)');
      args.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (stateFilter && stateFilter !== 'all') {
      whereClauses.push('bs.behavioural_state = ?');
      args.push(stateFilter);
    }

    const sessions = db
      .prepare(
        `
        SELECT
          bs.*,
          d.status AS financial_status,
          d.payment_state AS financial_payment_state,
          d.verified_at,
          d.utr_number != '' AS has_utr,
          c.title AS campaign_title,
          p.readiness_status AS prediction_readiness,
          p.estimated_probability,
          p.likelihood_band
        FROM donation_behaviour_sessions bs
        LEFT JOIN donations d ON d.id = bs.donation_id OR d.receipt_number = bs.donation_session_id
        LEFT JOIN campaigns c ON c.id = bs.campaign_id
        LEFT JOIN donation_behaviour_predictions p ON p.donation_session_id = bs.donation_session_id
        WHERE ${whereClauses.join(' AND ')}
        ORDER BY bs.last_activity_at DESC, bs.created_at DESC
        LIMIT ?
      `
      )
      .all(...args, limit);

    res.json({ sessions });
  });

  router.get('/intelligence/sessions/:receiptNumber', requireAdmin, (req, res) => {
    const ref = String(req.params.receiptNumber || '').trim();
    const journey = getSessionJourneyTimeline(ref);
    if (!journey.session && !journey.donation) {
      res.status(404).json({ error: 'Donation behaviour session not found.' });
      return;
    }
    res.json(journey);
  });

  // 7. Meta Status, Marketing API Sync, Manual Import & Two-Way Attribution
  router.get('/intelligence/meta-status', requireAdmin, (req, res) => {
    const { startDate, endDate } = resolveDateFilters(req.query);
    const status = getMetaIntegrationFullStatus();
    const attribution = getMetaAttributionAndOptimisation({ startDate, endDate });
    res.json({ status, ...attribution });
  });

  router.post(
    '/intelligence/meta/sync',
    requireAdmin,
    requirePermission('*'),
    async (req: express.Request & AdminAuthContext, res) => {
      const datePreset = String(req.body?.datePreset || 'last_30d');
      const since = typeof req.body?.since === 'string' ? req.body.since : undefined;
      const until = typeof req.body?.until === 'string' ? req.body.until : undefined;
      const syncResult = await syncMetaMarketingInsights({ datePreset, since, until });

      logAudit({
        adminUserId: req.adminUser!.id,
        action: 'meta_marketing_sync',
        entityType: 'meta_campaign_reporting',
        details: { ok: syncResult.ok, recordsSynced: syncResult.recordsSynced, datePreset },
        ipAddress: getClientIp(req),
      });

      if (!syncResult.ok) {
        res.status(syncResult.statusCode).json(syncResult);
        return;
      }
      res.json(syncResult);
    }
  );

  router.post(
    '/intelligence/meta/import',
    requireAdmin,
    requirePermission('*'),
    (req: express.Request & AdminAuthContext, res) => {
      const format = req.body?.format === 'json' ? 'json' : 'csv';
      const payload = String(req.body?.payload || '');
      const result = importManualMetaCampaignReport({ format, payload });

      logAudit({
        adminUserId: req.adminUser!.id,
        action: 'meta_manual_report_import',
        entityType: 'meta_campaign_reporting',
        details: { format, ok: result.ok, imported: result.imported },
        ipAddress: getClientIp(req),
      });

      if (!result.ok) {
        res.status(400).json(result);
        return;
      }
      res.json(result);
    }
  );

  // 8. Natural Language Donor Intelligence Assistant (read-only deterministic query router)
  router.post('/intelligence/assistant', requireAdmin, (req: express.Request & AdminAuthContext, res) => {
    const question = String(req.body?.question || '').trim();
    const startDate = typeof req.body?.startDate === 'string' ? req.body.startDate : undefined;
    const endDate = typeof req.body?.endDate === 'string' ? req.body.endDate : undefined;

    const response = answerDonorIntelligenceQuestion({ question, startDate, endDate });

    logAudit({
      adminUserId: req.adminUser?.id ?? null,
      action: 'donor_intelligence_assistant_query',
      entityType: 'analytics',
      details: { intent: response.intent, answered: response.answered, sampleSize: response.sampleSize },
      ipAddress: getClientIp(req),
    });

    res.json(response);
  });

  // 9. Data Retention Cleanup Control
  router.post(
    '/intelligence/retention/cleanup',
    requireAdmin,
    requirePermission('*'),
    (req: express.Request & AdminAuthContext, res) => {
      const retentionDays = Number(req.body?.retentionDays || 90);
      const result = runAnalyticsRetentionCleanup(retentionDays);

      logAudit({
        adminUserId: req.adminUser!.id,
        action: 'analytics_retention_cleanup',
        entityType: 'analytics_events',
        details: result,
        ipAddress: getClientIp(req),
      });

      res.json({ ok: true, ...result });
    }
  );
}
