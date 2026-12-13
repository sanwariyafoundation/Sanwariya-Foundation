import { db } from './db.ts';
import { getMetaCapiEnvStatus } from './metaCapi.ts';
import { getSharedIdempotencyCapabilities } from './idempotencyStore.ts';

export interface MetaIntegrationFullStatus {
  pixelId: string;
  graphApiVersion: string;
  primaryConversionEvent: 'Donate';
  currency: 'INR';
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
}

function getMarketingConfig(): {
  token: string;
  adAccountIdRaw: string;
  adAccountIdAct: string;
  configured: boolean;
} {
  const token = String(process.env.META_MARKETING_ACCESS_TOKEN || '').trim();
  const adAccountIdRaw = String(process.env.META_AD_ACCOUNT_ID || '').trim();
  const cleanedId = adAccountIdRaw.replace(/^act_/i, '').replace(/[^\d]/g, '');
  const adAccountIdAct = cleanedId ? `act_${cleanedId}` : '';
  return {
    token,
    adAccountIdRaw,
    adAccountIdAct,
    configured: Boolean(token && adAccountIdAct),
  };
}

export function getMetaIntegrationFullStatus(): MetaIntegrationFullStatus {
  const capiEnv = getMetaCapiEnvStatus();
  const mkt = getMarketingConfig();
  const persistCap = getSharedIdempotencyCapabilities();

  const capiCounts = db
    .prepare(
      `
      SELECT
        SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) AS sent_cnt,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed_cnt,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_cnt,
        SUM(CASE WHEN status = 'skipped_unconfigured' THEN 1 ELSE 0 END) AS skipped_cnt,
        MAX(CASE WHEN status = 'sent' THEN sent_at ELSE NULL END) AS last_sent_at
      FROM meta_capi_events
    `
    )
    .get() as {
    sent_cnt: number | null;
    failed_cnt: number | null;
    pending_cnt: number | null;
    skipped_cnt: number | null;
    last_sent_at: string | null;
  };

  const latestCapiRow = db
    .prepare(
      'SELECT last_error, fbtrace_id FROM meta_capi_events ORDER BY id DESC LIMIT 1'
    )
    .get() as { last_error: string; fbtrace_id: string } | undefined;

  const lastSync = db
    .prepare(
      'SELECT source_type, status, records_count, error_message, finished_at FROM meta_reporting_syncs ORDER BY id DESC LIMIT 1'
    )
    .get() as
    | {
        source_type: string;
        status: string;
        records_count: number;
        error_message: string;
        finished_at: string;
      }
    | undefined;

  const reportingCntRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM meta_campaign_reporting')
    .get() as { cnt: number };

  const sentCount = Number(capiCounts?.sent_cnt || 0);
  let honestStatusLabel = 'Configured (Pixel Only)';
  let honestDetail =
    'Meta Pixel ID 29529943619990963 is active on public pages. Server CAPI token is not configured in this environment, so server-side verified Donate dispatch is skipped until META_CAPI_ACCESS_TOKEN is set.';

  if (capiEnv.capiTokenConfigured && mkt.configured) {
    honestStatusLabel =
      sentCount > 0 ? 'Pixel + CAPI + Marketing API Configured & Active' : 'Pixel + CAPI + Marketing API Configured';
    honestDetail =
      sentCount > 0
        ? `CAPI has delivered ${sentCount} verified Donate event(s); Marketing API is configured for read-only campaign insights sync.`
        : 'Server CAPI & Marketing API credentials are present. Awaiting first verified donation or manual insights sync.';
  } else if (capiEnv.capiTokenConfigured) {
    honestStatusLabel = sentCount > 0 ? 'Pixel + CAPI Active (Marketing API Unconfigured)' : 'Pixel + CAPI Configured';
    honestDetail =
      'Browser Pixel and server CAPI are configured. Meta Marketing API insights sync requires META_MARKETING_ACCESS_TOKEN + META_AD_ACCOUNT_ID, or use Manual CSV/JSON Campaign Import.';
  } else if (mkt.configured) {
    honestStatusLabel = 'Pixel + Marketing API Configured (CAPI Token Missing)';
    honestDetail =
      'Marketing API insights sync is configured, while META_CAPI_ACCESS_TOKEN is not set in this environment.';
  }

  return {
    pixelId: capiEnv.pixelId,
    graphApiVersion: capiEnv.graphApiVersion,
    primaryConversionEvent: 'Donate',
    currency: 'INR',
    capiTokenConfigured: capiEnv.capiTokenConfigured,
    testEventCodeConfigured: capiEnv.testEventCodeConfigured,
    marketingTokenConfigured: mkt.configured,
    adAccountIdConfigured: Boolean(mkt.adAccountIdAct),
    adAccountIdNormalized: mkt.adAccountIdAct || 'not_configured',
    capabilities: {
      pixelConfigured: Boolean(capiEnv.pixelId),
      capiConfigured: capiEnv.capiTokenConfigured,
      marketingApiConfigured: mkt.configured,
      honestStatusLabel,
      honestDetail,
    },
    persistenceStatus: {
      backend: persistCap.backend,
      persistentAcrossInstances: persistCap.persistentAcrossInstances,
      architectureWarning: persistCap.persistentAcrossInstances
        ? 'Cross-instance CAPI idempotency store is backed by persistent distributed storage.'
        : 'Analytics and SQLite tables currently write to local/ephemeral storage (/tmp on Netlify Serverless). For multi-instance production persistence across serverless cold starts, migrate analytics & idempotency tables to managed Postgres (Neon/Supabase) or LibSQL (Turso) + Netlify Blobs/Upstash Redis.',
    },
    capiDeliverySummary: {
      sent: sentCount,
      failed: Number(capiCounts?.failed_cnt || 0),
      pending: Number(capiCounts?.pending_cnt || 0),
      skippedUnconfigured: Number(capiCounts?.skipped_cnt || 0),
      lastSentAt: capiCounts?.last_sent_at || null,
      lastError: latestCapiRow?.last_error || null,
      lastFbtraceId: latestCapiRow?.fbtrace_id || null,
    },
    lastMarketingSync: lastSync
      ? {
          sourceType: lastSync.source_type,
          status: lastSync.status,
          recordsCount: lastSync.records_count,
          errorMessage: lastSync.error_message,
          finishedAt: lastSync.finished_at,
        }
      : null,
    reportingRowsCount: Number(reportingCntRow?.cnt || 0),
  };
}

function safeNum(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function safeStr(val: unknown, maxLen = 120): string {
  return String(val ?? '')
    .replace(/[\r\n\t<>]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Syncs read-only campaign/adset insights from Meta Marketing API when configured.
 * Never invents campaign metrics if credentials are absent.
 */
export async function syncMetaMarketingInsights(params: {
  datePreset?: string;
  since?: string;
  until?: string;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: boolean; statusCode: number; recordsSynced: number; error?: string }> {
  const mkt = getMarketingConfig();
  if (!mkt.configured) {
    const msg =
      'Meta Marketing API is not configured on the server (requires META_MARKETING_ACCESS_TOKEN and META_AD_ACCOUNT_ID). Use Manual Campaign Report Import or configure server environment variables.';
    db.prepare(
      `
      INSERT INTO meta_reporting_syncs (source_type, status, records_count, error_message, finished_at)
      VALUES ('meta_api', 'unconfigured', 0, ?, datetime('now'))
    `
    ).run(msg);
    return { ok: false, statusCode: 400, recordsSynced: 0, error: msg };
  }

  const graphVer = getMetaCapiEnvStatus().graphApiVersion;
  const fields = [
    'campaign_id',
    'campaign_name',
    'adset_id',
    'adset_name',
    'impressions',
    'reach',
    'clicks',
    'inline_link_clicks',
    'spend',
    'ctr',
    'cpc',
    'cpm',
    'actions',
    'action_values',
  ].join(',');

  const query = new URLSearchParams({
    level: 'adset',
    fields,
    limit: '200',
  });

  if (params.since && params.until && /^\d{4}-\d{2}-\d{2}$/.test(params.since) && /^\d{4}-\d{2}-\d{2}$/.test(params.until)) {
    query.set('time_range', JSON.stringify({ since: params.since, until: params.until }));
  } else {
    const allowedPresets = new Set(['today', 'yesterday', 'last_7d', 'last_14d', 'last_30d', 'this_month', 'last_month']);
    const preset = allowedPresets.has(String(params.datePreset || '')) ? String(params.datePreset) : 'last_30d';
    query.set('date_preset', preset);
  }

  const endpoint = `https://graph.facebook.com/${graphVer}/${encodeURIComponent(
    mkt.adAccountIdAct
  )}/insights?${query.toString()}`;

  const fetchFn = params.fetchImpl || globalThis.fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetchFn(endpoint, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${mkt.token}`,
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const body = (await response.json()) as {
      data?: Array<Record<string, unknown>>;
      error?: { message?: string };
    };

    if (!response.ok || body.error) {
      const errMsg = safeStr(body.error?.message || `Meta Graph API returned HTTP ${response.status}`, 400).replace(
        mkt.token,
        '[REDACTED]'
      );
      db.prepare(
        `
        INSERT INTO meta_reporting_syncs (source_type, status, records_count, error_message, finished_at)
        VALUES ('meta_api', 'failed', 0, ?, datetime('now'))
      `
      ).run(errMsg);
      return { ok: false, statusCode: 502, recordsSynced: 0, error: errMsg };
    }

    const rows = Array.isArray(body.data) ? body.data : [];
    const insertStmt = db.prepare(
      `
      INSERT INTO meta_campaign_reporting (
        source_type, date_start, date_stop, account_id,
        campaign_id, campaign_name, adset_id, adset_name, ad_id, ad_name,
        impressions, reach, clicks, link_clicks, spend, currency,
        ctr, cpc, cpm, meta_reported_donations, meta_reported_value, attribution_setting
      )
      VALUES ('meta_api', ?, ?, ?, ?, ?, ?, ?, '', '', ?, ?, ?, ?, ?, 'INR', ?, ?, ?, ?, ?, ?)
    `
    );

    db.transaction(() => {
      db.prepare("DELETE FROM meta_campaign_reporting WHERE source_type = 'meta_api'").run();
      for (const r of rows) {
        const actions = Array.isArray(r.actions) ? (r.actions as Array<{ action_type?: string; value?: string | number }>) : [];
        const actionValues = Array.isArray(r.action_values)
          ? (r.action_values as Array<{ action_type?: string; value?: string | number }>)
          : [];

        const donateAct = actions.find(
          (a) =>
            a.action_type === 'donate_total' ||
            a.action_type === 'offsite_conversion.fb_pixel_donate' ||
            a.action_type === 'donate' ||
            a.action_type === 'purchase'
        );
        const donateVal = actionValues.find(
          (a) =>
            a.action_type === 'donate_total' ||
            a.action_type === 'offsite_conversion.fb_pixel_donate' ||
            a.action_type === 'donate' ||
            a.action_type === 'purchase'
        );

        insertStmt.run(
          safeStr(r.date_start, 20) || new Date().toISOString().slice(0, 10),
          safeStr(r.date_stop, 20) || new Date().toISOString().slice(0, 10),
          mkt.adAccountIdAct,
          safeStr(r.campaign_id, 80),
          safeStr(r.campaign_name, 160),
          safeStr(r.adset_id, 80),
          safeStr(r.adset_name, 160),
          Math.round(safeNum(r.impressions)),
          Math.round(safeNum(r.reach)),
          Math.round(safeNum(r.clicks)),
          Math.round(safeNum(r.inline_link_clicks)),
          Math.round(safeNum(r.spend) * 100) / 100,
          Math.round(safeNum(r.ctr) * 1000) / 1000,
          Math.round(safeNum(r.cpc) * 100) / 100,
          Math.round(safeNum(r.cpm) * 100) / 100,
          Math.round(safeNum(donateAct?.value)),
          Math.round(safeNum(donateVal?.value) * 100) / 100,
          'meta_api_default'
        );
      }
      db.prepare(
        `
        INSERT INTO meta_reporting_syncs (source_type, status, records_count, error_message, finished_at)
        VALUES ('meta_api', 'ok', ?, '', datetime('now'))
      `
      ).run(rows.length);
    })();

    return { ok: true, statusCode: 200, recordsSynced: rows.length };
  } catch (err) {
    clearTimeout(timeout);
    const errMsg = safeStr(err instanceof Error ? err.message : 'Meta API request failed', 350).replace(
      mkt.token,
      '[REDACTED]'
    );
    db.prepare(
      `
      INSERT INTO meta_reporting_syncs (source_type, status, records_count, error_message, finished_at)
      VALUES ('meta_api', 'failed', 0, ?, datetime('now'))
    `
    ).run(errMsg);
    return { ok: false, statusCode: 502, recordsSynced: 0, error: errMsg };
  }
}

function parseSimpleCsvLine(line: string): string[] {
  const result: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

/**
 * Imports manual Meta Ads Manager CSV or JSON reporting rows safely when Marketing API is absent.
 * Explicitly labels rows as `source_type = 'manual_import'`.
 */
export function importManualMetaCampaignReport(input: {
  format: 'csv' | 'json';
  payload: string;
}): { ok: boolean; imported: number; error?: string } {
  const raw = String(input.payload || '').trim();
  if (!raw || raw.length > 500000) {
    return { ok: false, imported: 0, error: 'Report payload is empty or exceeds 500KB limit.' };
  }

  let parsedRows: Array<Record<string, unknown>> = [];

  if (input.format === 'json') {
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return { ok: false, imported: 0, error: 'JSON import must be an array of campaign report objects.' };
      }
      parsedRows = parsed.slice(0, 300);
    } catch {
      return { ok: false, imported: 0, error: 'Invalid JSON payload.' };
    }
  } else {
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      return {
        ok: false,
        imported: 0,
        error: 'CSV import requires a header row plus at least one data row.',
      };
    }
    const headers = parseSimpleCsvLine(lines[0]).map((h) =>
      h.toLowerCase().replace(/[^a-z0-9_]/g, '_')
    );
    for (const line of lines.slice(1, 301)) {
      const vals = parseSimpleCsvLine(line);
      const obj: Record<string, unknown> = {};
      headers.forEach((h, idx) => {
        obj[h] = vals[idx] ?? '';
      });
      parsedRows.push(obj);
    }
  }

  if (parsedRows.length === 0) {
    return { ok: false, imported: 0, error: 'No campaign reporting rows found.' };
  }

  const today = new Date().toISOString().slice(0, 10);
  const insertStmt = db.prepare(
    `
    INSERT INTO meta_campaign_reporting (
      source_type, date_start, date_stop, account_id,
      campaign_id, campaign_name, adset_id, adset_name, ad_id, ad_name,
      impressions, reach, clicks, link_clicks, spend, currency,
      ctr, cpc, cpm, meta_reported_donations, meta_reported_value, attribution_setting
    )
    VALUES ('manual_import', ?, ?, 'manual_import', ?, ?, '', ?, '', '', ?, ?, ?, ?, ?, 'INR', ?, ?, ?, ?, ?, 'manual_csv_import')
  `
  );

  let imported = 0;
  db.transaction(() => {
    for (const row of parsedRows) {
      const campName = safeStr(row.campaign_name ?? row.campaign ?? row.utm_campaign ?? '', 160);
      if (!campName) continue;
      const impressions = Math.round(safeNum(row.impressions));
      const clicks = Math.round(safeNum(row.clicks));
      const linkClicks = Math.round(safeNum(row.link_clicks ?? row.inline_link_clicks ?? clicks));
      const spend = Math.round(safeNum(row.spend ?? row.amount_spent_inr) * 100) / 100;
      const ctr =
        row.ctr !== undefined && row.ctr !== ''
          ? Math.round(safeNum(row.ctr) * 1000) / 1000
          : impressions > 0
          ? Math.round((clicks / impressions) * 100000) / 1000
          : 0;
      const cpc =
        row.cpc !== undefined && row.cpc !== ''
          ? Math.round(safeNum(row.cpc) * 100) / 100
          : clicks > 0
          ? Math.round((spend / clicks) * 100) / 100
          : 0;
      const cpm =
        row.cpm !== undefined && row.cpm !== ''
          ? Math.round(safeNum(row.cpm) * 100) / 100
          : impressions > 0
          ? Math.round(((spend / impressions) * 1000) * 100) / 100
          : 0;

      insertStmt.run(
        safeStr(row.date_start ?? row.reporting_starts ?? today, 20) || today,
        safeStr(row.date_stop ?? row.reporting_ends ?? today, 20) || today,
        safeStr(row.campaign_id ?? '', 80),
        campName,
        safeStr(row.adset_name ?? row.ad_set_name ?? '', 160),
        impressions,
        Math.round(safeNum(row.reach)),
        clicks,
        linkClicks,
        spend,
        ctr,
        cpc,
        cpm,
        Math.round(safeNum(row.meta_reported_donations ?? row.results ?? row.donations)),
        Math.round(safeNum(row.meta_reported_value ?? row.purchase_conversion_value ?? row.value) * 100) / 100
      );
      imported += 1;
    }

    db.prepare(
      `
      INSERT INTO meta_reporting_syncs (source_type, status, records_count, error_message, finished_at)
      VALUES ('manual_import', ?, ?, ?, datetime('now'))
    `
    ).run(imported > 0 ? 'ok' : 'failed', imported, imported > 0 ? '' : 'No valid campaign_name rows found.');
  })();

  return imported > 0
    ? { ok: true, imported }
    : { ok: false, imported: 0, error: 'Rows lacked a valid campaign_name column.' };
}

export interface AttributionComparisonRow {
  campaignKey: string;
  sourceType: 'meta_api' | 'manual_import' | 'first_party_only';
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
}

export interface OptimisationInsight {
  id: string;
  category: 'ad_efficiency' | 'ux_friction' | 'amount_pricing' | 'device_gap' | 'data_sufficiency';
  severity: 'info' | 'warning' | 'actionable';
  title: string;
  evidence: string;
  recommendation: string;
  sampleSize: number;
}

/**
 * Generates Two-Way Attribution Comparison + Evidence-Based Ad & UX Friction Diagnostics.
 * Strictly NEVER claims autonomous edits or confuses Meta attribution with verified bank confirmation.
 */
export function getMetaAttributionAndOptimisation(params?: {
  startDate?: string;
  endDate?: string;
}): {
  comparison: AttributionComparisonRow[];
  insights: OptimisationInsight[];
  reportingRows: Array<Record<string, unknown>>;
} {
  const start = params?.startDate && /^\d{4}-\d{2}-\d{2}$/.test(params.startDate) ? params.startDate : '1970-01-01';
  const end = params?.endDate && /^\d{4}-\d{2}-\d{2}$/.test(params.endDate) ? params.endDate : '2099-12-31';

  const reportingRows = db
    .prepare(
      `
      SELECT *
      FROM meta_campaign_reporting
      WHERE date_stop >= ? AND date_start <= ?
      ORDER BY id DESC
      LIMIT 200
    `
    )
    .all(start, end) as Array<Record<string, unknown>>;

  const metaGrouped = db
    .prepare(
      `
      SELECT
        campaign_name,
        MAX(source_type) AS source_type,
        SUM(spend) AS spend,
        SUM(clicks) AS clicks,
        SUM(meta_reported_donations) AS meta_donations,
        SUM(meta_reported_value) AS meta_value
      FROM meta_campaign_reporting
      WHERE date_stop >= ? AND date_start <= ?
      GROUP BY LOWER(campaign_name)
    `
    )
    .all(start, end) as Array<{
    campaign_name: string;
    source_type: 'meta_api' | 'manual_import';
    spend: number;
    clicks: number;
    meta_donations: number;
    meta_value: number;
  }>;

  const firstPartyGrouped = db
    .prepare(
      `
      SELECT
        COALESCE(NULLIF(s.utm_campaign, ''), NULLIF(s.referrer_category, ''), 'direct') AS campaign_key,
        COUNT(DISTINCT s.session_id) AS fp_sessions,
        COUNT(DISTINCT bs.donation_session_id) AS qr_sessions,
        SUM(CASE WHEN bs.utr_submitted_at != '' THEN 1 ELSE 0 END) AS utr_sessions,
        SUM(CASE WHEN d.status = 'verified' AND d.payment_state = 'SUCCESS' THEN 1 ELSE 0 END) AS verified_cnt,
        COALESCE(SUM(CASE WHEN d.status = 'verified' AND d.payment_state = 'SUCCESS' THEN d.amount_paise ELSE 0 END), 0) AS verified_paise
      FROM analytics_sessions s
      LEFT JOIN donation_behaviour_sessions bs ON bs.session_id = s.session_id
      LEFT JOIN donations d ON d.id = bs.donation_id
      WHERE substr(s.created_at, 1, 10) >= ? AND substr(s.created_at, 1, 10) <= ?
      GROUP BY LOWER(COALESCE(NULLIF(s.utm_campaign, ''), NULLIF(s.referrer_category, ''), 'direct'))
    `
    )
    .all(start, end) as Array<{
    campaign_key: string;
    fp_sessions: number;
    qr_sessions: number;
    utr_sessions: number;
    verified_cnt: number;
    verified_paise: number;
  }>;

  const fpMap = new Map<string, (typeof firstPartyGrouped)[number]>();
  for (const row of firstPartyGrouped) {
    fpMap.set(row.campaign_key.toLowerCase(), row);
  }

  const comparison: AttributionComparisonRow[] = [];
  const seenKeys = new Set<string>();

  for (const m of metaGrouped) {
    const key = m.campaign_name.toLowerCase();
    seenKeys.add(key);
    const fp = fpMap.get(key);
    const verifiedRevenueInr = Math.round(((fp?.verified_paise || 0) / 100) * 100) / 100;
    const verifiedDonations = Number(fp?.verified_cnt || 0);
    const gap =
      m.meta_donations !== verifiedDonations
        ? `Meta reports ${m.meta_donations} vs ${verifiedDonations} bank/gateway verified (${m.source_type === 'meta_api' ? 'Meta API' : 'Manual Import'}).`
        : 'Meta reported count aligns with first-party verified DB count.';

    comparison.push({
      campaignKey: m.campaign_name,
      sourceType: m.source_type,
      metaSpendInr: Math.round(m.spend * 100) / 100,
      metaClicks: m.clicks,
      metaReportedDonations: m.meta_donations,
      metaReportedValueInr: Math.round(m.meta_value * 100) / 100,
      firstPartySessions: fp?.fp_sessions || 0,
      qrGeneratedSessions: fp?.qr_sessions || 0,
      utrSubmittedSessions: fp?.utr_sessions || 0,
      verifiedDonations,
      verifiedRevenueInr,
      attributedGapNotice: gap,
    });
  }

  for (const fp of firstPartyGrouped) {
    const key = fp.campaign_key.toLowerCase();
    if (seenKeys.has(key)) continue;
    const verifiedRevenueInr = Math.round((fp.verified_paise / 100) * 100) / 100;
    comparison.push({
      campaignKey: fp.campaign_key,
      sourceType: 'first_party_only',
      metaSpendInr: 0,
      metaClicks: 0,
      metaReportedDonations: 0,
      metaReportedValueInr: 0,
      firstPartySessions: fp.fp_sessions,
      qrGeneratedSessions: fp.qr_sessions,
      utrSubmittedSessions: fp.utr_sessions,
      verifiedDonations: fp.verified_cnt,
      verifiedRevenueInr,
      attributedGapNotice: 'First-party observed sessions (no matching Meta campaign reporting row).',
    });
  }

  // Generate evidence-based UX & Ad insights
  const insights: OptimisationInsight[] = [];

  const behAgg = db
    .prepare(
      `
      SELECT
        COUNT(*) AS total_qr,
        SUM(CASE WHEN qr_return_count > 0 THEN 1 ELSE 0 END) AS returned_cnt,
        SUM(CASE WHEN utr_submitted_at != '' THEN 1 ELSE 0 END) AS utr_cnt,
        SUM(CASE WHEN instructions_open_count > 0 THEN 1 ELSE 0 END) AS instr_cnt,
        SUM(CASE WHEN behavioural_state IN ('EXPIRED', 'POSSIBLY_ABANDONED', 'ABANDONED') THEN 1 ELSE 0 END) AS drop_cnt,
        AVG(CASE WHEN foreground_qr_ms > 0 THEN foreground_qr_ms ELSE NULL END) AS avg_fg_ms
      FROM donation_behaviour_sessions
      WHERE substr(created_at, 1, 10) >= ? AND substr(created_at, 1, 10) <= ?
    `
    )
    .get(start, end) as {
    total_qr: number;
    returned_cnt: number;
    utr_cnt: number;
    instr_cnt: number;
    drop_cnt: number;
    avg_fg_ms: number | null;
  };

  const totalQr = Number(behAgg?.total_qr || 0);
  if (totalQr < 10) {
    insights.push({
      id: 'sample-sufficiency',
      category: 'data_sufficiency',
      severity: 'info',
      title: 'Early first-party behaviour baseline',
      evidence: `Currently tracking ${totalQr} QR donation session(s) in this window.`,
      recommendation:
        'Continue collecting organic & campaign sessions before making major ad budget reallocations. At least 15–30 QR sessions per segment improves confidence.',
      sampleSize: totalQr,
    });
  } else {
    const returnNoUtr = Math.max(0, Number(behAgg.returned_cnt || 0) - Number(behAgg.utr_cnt || 0));
    if (returnNoUtr >= 3) {
      insights.push({
        id: 'qr-return-utr-friction',
        category: 'ux_friction',
        severity: 'warning',
        title: 'Donors return from UPI app without submitting UTR reference',
        evidence: `${behAgg.returned_cnt} donor(s) returned after opening their UPI app, and ${returnNoUtr} left before submitting a UTR reference (sample n=${totalQr}).`,
        recommendation:
          'Test highlighting the 12-digit UTR lookup hint visually above the fold once a donor returns from their UPI app.',
        sampleSize: totalQr,
      });
    }

    const dropRate = behAgg.drop_cnt / totalQr;
    if (dropRate >= 0.4) {
      insights.push({
        id: 'qr-abandonment-rate',
        category: 'ux_friction',
        severity: 'actionable',
        title: 'Elevated QR stage drop-off observed',
        evidence: `${behAgg.drop_cnt} of ${totalQr} QR sessions (${Math.round(dropRate * 100)}%) expired or exited without verification.`,
        recommendation:
          'Review mobile QR sizing, direct UPI app intent visibility, and time-to-UTR prompts on 360px viewports.',
        sampleSize: totalQr,
      });
    }
  }

  for (const c of comparison) {
    if (c.metaSpendInr >= 500 && c.verifiedDonations === 0 && (c.metaClicks >= 20 || c.firstPartySessions >= 15)) {
      insights.push({
        id: `spend-no-verified-${c.campaignKey}`,
        category: 'ad_efficiency',
        severity: 'warning',
        title: `Spend without verified donations on "${c.campaignKey}"`,
        evidence: `₹${c.metaSpendInr.toFixed(0)} spend, ${c.metaClicks} Meta clicks, ${c.firstPartySessions} site sessions, 0 verified donations.`,
        recommendation:
          'Inspect campaign landing page alignment, audience intent, and whether donors drop at QR vs UTR stage before increasing spend.',
        sampleSize: Math.max(c.metaClicks, c.firstPartySessions),
      });
    }
  }

  return {
    comparison,
    insights,
    reportingRows,
  };
}
