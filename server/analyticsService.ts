import crypto from 'crypto';
import type { Request } from 'express';
import { db } from './db.ts';
import { SERVER_SIGNING_SECRET, safeCompareHex } from './security.ts';

export type ConsentState = 'granted' | 'essential_only' | 'denied';
export type DeviceCategory = 'mobile' | 'tablet' | 'desktop' | 'unknown';
export type ReferrerCategory = 'direct' | 'meta_social' | 'search' | 'internal' | 'other_referral';

export type BehaviouralSessionState =
  | 'CREATED'
  | 'FORM_STARTED'
  | 'QR_GENERATED'
  | 'QR_VIEWING'
  | 'QR_HIDDEN'
  | 'QR_RETURNED'
  | 'UTR_SUBMITTED'
  | 'AWAITING_VERIFICATION'
  | 'VERIFIED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'ABANDONED'
  | 'POSSIBLY_ABANDONED'
  | 'UNKNOWN';

export const ALLOWED_ANALYTICS_EVENTS = new Set([
  'page_view',
  'route_change',
  'page_exit',
  'page_return',
  'navigation_open',
  'navigation_close',
  'external_link_click',
  'campaign_list_view',
  'campaign_detail_view',
  'campaign_card_click',
  'campaign_donate_click',
  'campaign_share_click',
  'campaign_return_visit',
  'donate_page_view',
  'donation_amount_selected',
  'donation_amount_changed',
  'custom_amount_entered',
  'donation_form_started',
  'donation_form_completed',
  'donation_submit_clicked',
  'donation_session_created',
  'donation_session_creation_failed',
  'qr_session_created',
  'qr_page_opened',
  'qr_rendered',
  'qr_visible',
  'qr_visibility_hidden',
  'qr_visibility_restored',
  'qr_copy_clicked',
  'qr_download_clicked',
  'qr_refresh_clicked',
  'qr_instructions_opened',
  'qr_instructions_closed',
  'qr_session_reopened',
  'qr_page_exit',
  'qr_page_return',
  'qr_session_expired',
  'utr_submission_started',
  'utr_submitted',
  'utr_submission_rejected',
]);

const ALLOWED_METADATA_KEYS = new Set([
  'preset_vs_custom',
  'interval_ms',
  'duration_ms',
  'visibility_state',
  'link_domain',
  'link_type',
  'scroll_depth_bucket',
  'share_channel',
  'selection_source',
  'reason_code',
  'is_bfcache',
  'navigation_type',
  'menu_surface',
  'target_path',
  'previous_amount_inr',
  'language',
  'viewport_bucket',
  'has_error',
]);

const SESSION_TTL_MINUTES = 30;
const VISITOR_ID_REGEX = /^vis_[a-f0-9]{16,40}$/;
const SESSION_ID_REGEX = /^ses_[a-f0-9]{16,40}$/;
const DONATION_REF_REGEX = /^SF-\d{8}-[A-F0-9]{6}$/;

export function isValidVisitorId(id: unknown): id is string {
  return typeof id === 'string' && VISITOR_ID_REGEX.test(id);
}

export function isValidSessionId(id: unknown): id is string {
  return typeof id === 'string' && SESSION_ID_REGEX.test(id);
}

export function isValidDonationSessionRef(id: unknown): id is string {
  return typeof id === 'string' && DONATION_REF_REGEX.test(id);
}

export function generateOpaqueId(prefix: 'vis' | 'ses'): string {
  return `${prefix}_${crypto.randomBytes(12).toString('hex')}`;
}

export function signAnalyticsSession(visitorId: string, sessionId: string): string {
  return crypto
    .createHmac('sha256', SERVER_SIGNING_SECRET)
    .update(`sf_analytics_v1:${visitorId}:${sessionId}`)
    .digest('hex');
}

export function verifyAnalyticsSessionToken(
  visitorId: string,
  sessionId: string,
  token: string
): boolean {
  if (!isValidVisitorId(visitorId) || !isValidSessionId(sessionId) || typeof token !== 'string') {
    return false;
  }
  const cleanToken = token.trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(cleanToken)) return false;
  const expected = signAnalyticsSession(visitorId, sessionId);
  return safeCompareHex(expected, cleanToken);
}

export function categorizeDeviceFromUserAgent(uaRaw: string | undefined): DeviceCategory {
  const ua = String(uaRaw || '').toLowerCase();
  if (!ua) return 'unknown';
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua)) return 'tablet';
  if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return 'mobile';
  return 'desktop';
}

export function categorizeReferrer(
  rawReferrer: unknown,
  utmSource: string,
  fbclid: string,
  ownHost?: string
): ReferrerCategory {
  const srcLower = utmSource.toLowerCase();
  if (
    fbclid ||
    srcLower === 'facebook' ||
    srcLower === 'fb' ||
    srcLower === 'instagram' ||
    srcLower === 'ig' ||
    srcLower === 'meta'
  ) {
    return 'meta_social';
  }
  const ref = String(rawReferrer || '').trim();
  if (!ref) return 'direct';
  try {
    const parsed = new URL(ref);
    const host = parsed.hostname.toLowerCase();
    if (ownHost && host === ownHost.toLowerCase()) return 'internal';
    if (
      host.includes('facebook.com') ||
      host.includes('instagram.com') ||
      host.includes('fb.com') ||
      host.includes('l.facebook.com') ||
      host.includes('m.facebook.com')
    ) {
      return 'meta_social';
    }
    if (
      host.includes('google.') ||
      host.includes('bing.com') ||
      host.includes('duckduckgo.com') ||
      host.includes('yahoo.com')
    ) {
      return 'search';
    }
    return 'other_referral';
  } catch {
    return 'direct';
  }
}

export function sanitizePagePath(rawPath: unknown): string {
  const str = String(rawPath || '/').trim();
  const qIdx = str.indexOf('?');
  const hIdx = str.indexOf('#');
  const cut = Math.min(qIdx >= 0 ? qIdx : str.length, hIdx >= 0 ? hIdx : str.length);
  const base = str.slice(0, cut) || '/';
  if (!base.startsWith('/')) return '/';
  return base.slice(0, 180);
}

export function sanitizeShortTag(raw: unknown, maxLen = 90): string {
  const clean = String(raw || '')
    .replace(/[\r\n\t<>]/g, ' ')
    .trim();
  // Strip accidental email/phone/PAN patterns if ever placed in query params
  if (/[^\s@]+@[^\s@]+\.[^\s@]{2,}/.test(clean)) return '[REDACTED_EMAIL]';
  if (/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(clean.toUpperCase())) return '[REDACTED_ID]';
  if (/^\+?\d[\d\s-]{8,14}$/.test(clean)) return '[REDACTED_PHONE]';
  return clean.slice(0, maxLen);
}

export function sanitizeConsentState(raw: unknown): ConsentState {
  if (raw === 'granted' || raw === 'essential_only' || raw === 'denied') return raw;
  return 'essential_only';
}

export function sanitizeEventMetadata(raw: unknown): Record<string, string | number | boolean> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, string | number | boolean> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!ALLOWED_METADATA_KEYS.has(key)) continue;
    if (typeof val === 'boolean') {
      out[key] = val;
    } else if (typeof val === 'number' && Number.isFinite(val)) {
      out[key] = Math.max(0, Math.min(86400000, Math.round(val * 100) / 100));
    } else if (typeof val === 'string') {
      out[key] = sanitizeShortTag(val, 80);
    }
  }
  return out;
}

function sanitizeIsoTimestamp(raw: unknown): string {
  const str = String(raw || '').trim();
  if (str) {
    const ms = Date.parse(str);
    if (Number.isFinite(ms)) {
      const now = Date.now();
      // Clamp timestamps slightly if clock skewed > 1 day in future or > 30 days old
      if (ms <= now + 86400000 && ms >= now - 30 * 86400000) {
        return new Date(ms).toISOString();
      }
    }
  }
  return new Date().toISOString();
}

export interface SessionBootstrapInput {
  visitorId?: unknown;
  sessionId?: unknown;
  sessionToken?: unknown;
  landingPath?: unknown;
  referrer?: unknown;
  utmSource?: unknown;
  utmMedium?: unknown;
  utmCampaign?: unknown;
  utmContent?: unknown;
  utmTerm?: unknown;
  fbclid?: unknown;
  fbp?: unknown;
  fbc?: unknown;
  consentState?: unknown;
}

export function bootstrapOrResumeAnalyticsSession(
  input: SessionBootstrapInput,
  req: Request
): {
  visitorId: string;
  sessionId: string;
  sessionToken: string;
  isReturning: boolean;
  sessionNumber: number;
  deviceCategory: DeviceCategory;
  referrerCategory: ReferrerCategory;
  expiresAt: string;
} {
  const consent = sanitizeConsentState(input.consentState);
  const deviceCategory = categorizeDeviceFromUserAgent(req.headers['user-agent']);
  const landingPath = sanitizePagePath(input.landingPath);
  const utmSource = sanitizeShortTag(input.utmSource, 80);
  const utmMedium = sanitizeShortTag(input.utmMedium, 80);
  const utmCampaign = sanitizeShortTag(input.utmCampaign, 120);
  const utmContent = sanitizeShortTag(input.utmContent, 120);
  const utmTerm = sanitizeShortTag(input.utmTerm, 120);
  const fbclid = sanitizeShortTag(input.fbclid, 150);
  const fbpRaw = String(input.fbp || '').trim();
  const fbcRaw = String(input.fbc || '').trim();
  const fbp = /^fb\.\d+\.\d+\.\d{1,30}$/.test(fbpRaw) ? fbpRaw.slice(0, 120) : '';
  const fbc = /^fb\.\d+\.\d+\.[A-Za-z0-9._-]{1,160}$/.test(fbcRaw) ? fbcRaw.slice(0, 220) : '';

  const ownHost = String(req.get('host') || '').split(':')[0];
  const referrerCategory = categorizeReferrer(input.referrer, utmSource, fbclid, ownHost);

  const nowIso = new Date().toISOString();
  const expiresAtIso = new Date(Date.now() + SESSION_TTL_MINUTES * 60 * 1000).toISOString();

  // Check if caller presented a valid existing signed session
  if (
    isValidVisitorId(input.visitorId) &&
    isValidSessionId(input.sessionId) &&
    typeof input.sessionToken === 'string' &&
    verifyAnalyticsSessionToken(input.visitorId, input.sessionId, input.sessionToken)
  ) {
    const existingSes = db
      .prepare('SELECT session_id, visitor_id, is_returning, session_number, expires_at FROM analytics_sessions WHERE session_id = ?')
      .get(input.sessionId) as
      | {
          session_id: string;
          visitor_id: string;
          is_returning: number;
          session_number: number;
          expires_at: string;
        }
      | undefined;

    if (existingSes && existingSes.visitor_id === input.visitorId && Date.parse(existingSes.expires_at) > Date.now()) {
      db.prepare(
        `
        UPDATE analytics_sessions
        SET last_activity_at = ?, expires_at = ?, consent_state = ?,
            fbp = COALESCE(NULLIF(?, ''), fbp),
            fbc = COALESCE(NULLIF(?, ''), fbc)
        WHERE session_id = ?
      `
      ).run(nowIso, expiresAtIso, consent, fbp, fbc, input.sessionId);
      return {
        visitorId: input.visitorId,
        sessionId: input.sessionId,
        sessionToken: signAnalyticsSession(input.visitorId, input.sessionId),
        isReturning: existingSes.is_returning === 1,
        sessionNumber: existingSes.session_number,
        deviceCategory,
        referrerCategory,
        expiresAt: expiresAtIso,
      };
    }
  }

  // Otherwise resolve visitor (if valid visitorId and exists in DB) or mint new cryptographic visitorId
  let visitorId = isValidVisitorId(input.visitorId) ? input.visitorId : generateOpaqueId('vis');
  let isReturning = false;
  let sessionNumber = 1;

  db.transaction(() => {
    const existingVis = db
      .prepare('SELECT visitor_id, visit_count FROM analytics_visitors WHERE visitor_id = ?')
      .get(visitorId) as { visitor_id: string; visit_count: number } | undefined;

    if (existingVis && consent !== 'denied') {
      isReturning = true;
      sessionNumber = existingVis.visit_count + 1;
      db.prepare(
        'UPDATE analytics_visitors SET last_seen_at = ?, visit_count = ?, device_category = ? WHERE visitor_id = ?'
      ).run(nowIso, sessionNumber, deviceCategory, visitorId);
    } else {
      if (consent === 'denied') {
        visitorId = generateOpaqueId('vis');
      }
      db.prepare(
        `
        INSERT INTO analytics_visitors (
          visitor_id, first_seen_at, last_seen_at, visit_count,
          first_utm_source, first_utm_medium, first_utm_campaign, first_utm_content, first_utm_term,
          first_fbclid, first_referrer_category, first_landing_path, device_category
        )
        VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
      ).run(
        visitorId,
        nowIso,
        nowIso,
        utmSource,
        utmMedium,
        utmCampaign,
        utmContent,
        utmTerm,
        fbclid,
        referrerCategory,
        landingPath,
        deviceCategory
      );
    }

    const newSessionId = generateOpaqueId('ses');
    db.prepare(
      `
      INSERT INTO analytics_sessions (
        session_id, visitor_id, created_at, last_activity_at, expires_at,
        is_returning, session_number, landing_path, exit_path, referrer_category,
        utm_source, utm_medium, utm_campaign, utm_content, utm_term,
        fbclid, fbp, fbc, consent_state, page_views_count, device_category
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
    `
    ).run(
      newSessionId,
      visitorId,
      nowIso,
      nowIso,
      expiresAtIso,
      isReturning ? 1 : 0,
      sessionNumber,
      landingPath,
      landingPath,
      referrerCategory,
      utmSource,
      utmMedium,
      utmCampaign,
      utmContent,
      utmTerm,
      fbclid,
      fbp,
      fbc,
      consent,
      deviceCategory
    );

    const day = nowIso.slice(0, 10);
    upsertDailyMetric(day, 'sessions_started', referrerCategory, 1);
    upsertDailyMetric(day, 'sessions_started', 'all', 1);

    input.sessionId = newSessionId;
  })();

  const finalSessionId = String(input.sessionId);
  return {
    visitorId,
    sessionId: finalSessionId,
    sessionToken: signAnalyticsSession(visitorId, finalSessionId),
    isReturning,
    sessionNumber,
    deviceCategory,
    referrerCategory,
    expiresAt: expiresAtIso,
  };
}

function upsertDailyMetric(day: string, metricKey: string, dimensionKey: string, delta: number): void {
  db.prepare(
    `
    INSERT INTO analytics_daily_aggregates (day, metric_key, dimension_key, value_num, updated_at)
    VALUES (?, ?, ?, ?, datetime('now'))
    ON CONFLICT(day, metric_key, dimension_key) DO UPDATE SET
      value_num = analytics_daily_aggregates.value_num + excluded.value_num,
      updated_at = datetime('now')
  `
  ).run(day, metricKey, dimensionKey || 'all', delta);
}

export interface IncomingAnalyticsEvent {
  eventId?: unknown;
  eventName?: unknown;
  donationSessionId?: unknown;
  eventTimestamp?: unknown;
  pagePath?: unknown;
  referrerCategory?: unknown;
  campaignId?: unknown;
  campaignSlug?: unknown;
  donationAmountInr?: unknown;
  currency?: unknown;
  metadata?: unknown;
}

const HIGH_ENGAGEMENT_FG_MS = 15000;

function resolveCampaignRef(campaignIdRaw: unknown, campaignSlugRaw: unknown): {
  campaignId: number | null;
  campaignSlug: string;
} {
  let campaignId: number | null = null;
  if (campaignIdRaw !== null && campaignIdRaw !== undefined && campaignIdRaw !== '') {
    const n = Number(campaignIdRaw);
    if (Number.isInteger(n) && n > 0) campaignId = n;
  }
  const campaignSlug = sanitizeShortTag(campaignSlugRaw, 120);
  if (!campaignId && campaignSlug) {
    const row = db.prepare('SELECT id FROM campaigns WHERE slug = ?').get(campaignSlug) as
      | { id: number }
      | undefined;
    if (row) campaignId = row.id;
  }
  return { campaignId, campaignSlug };
}

function applyBehaviouralEventUpdate(params: {
  donationSessionId: string;
  visitorId: string;
  sessionId: string;
  eventName: string;
  eventTimestamp: string;
  campaignId: number | null;
  campaignSlug: string;
  donationAmountInr: number | null;
  metadata: Record<string, string | number | boolean>;
  sessionMeta?: {
    referrer_category: string;
    utm_campaign: string;
    device_category: string;
  };
}): void {
  const ref = params.donationSessionId;
  if (!isValidDonationSessionRef(ref)) return;

  // Fetch or create behavioural tracking row (strictly never modifies financial payment_state!)
  let existing = db
    .prepare('SELECT * FROM donation_behaviour_sessions WHERE donation_session_id = ?')
    .get(ref) as
    | {
        donation_session_id: string;
        donation_id: number | null;
        behavioural_state: BehaviouralSessionState;
        first_qr_display_at: string;
        foreground_qr_ms: number;
        hidden_qr_ms: number;
        first_return_after_ms: number | null;
        qr_open_count: number;
        qr_return_count: number;
        qr_download_count: number;
        qr_copy_count: number;
        instructions_open_count: number;
        utr_submitted_at: string;
      }
    | undefined;

  if (!existing) {
    // Link donation_id only if receipt_number already exists in donations table
    const linkedDonation = db
      .prepare('SELECT id, amount_paise, campaign_id FROM donations WHERE receipt_number = ?')
      .get(ref) as { id: number; amount_paise: number; campaign_id: number | null } | undefined;

    const amountPaise =
      linkedDonation?.amount_paise ??
      (params.donationAmountInr && params.donationAmountInr > 0
        ? Math.round(params.donationAmountInr * 100)
        : 0);

    db.prepare(
      `
      INSERT OR IGNORE INTO donation_behaviour_sessions (
        donation_session_id, donation_id, visitor_id, session_id, campaign_id, campaign_slug,
        amount_paise, behavioural_state, attribution_source, utm_campaign, device_category, last_activity_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, 'CREATED', ?, ?, ?, ?)
    `
    ).run(
      ref,
      linkedDonation?.id ?? null,
      params.visitorId,
      params.sessionId,
      params.campaignId ?? linkedDonation?.campaign_id ?? null,
      params.campaignSlug,
      amountPaise,
      params.sessionMeta?.referrer_category || 'direct',
      params.sessionMeta?.utm_campaign || '',
      params.sessionMeta?.device_category || 'unknown',
      params.eventTimestamp
    );

    existing = db
      .prepare('SELECT * FROM donation_behaviour_sessions WHERE donation_session_id = ?')
      .get(ref) as typeof existing;
  }

  if (!existing) return;

  const isTerminalState =
    existing.behavioural_state === 'VERIFIED' ||
    existing.behavioural_state === 'REJECTED' ||
    existing.behavioural_state === 'EXPIRED';

  const intervalMs =
    typeof params.metadata.interval_ms === 'number'
      ? Math.max(0, Math.min(3600000, Math.round(params.metadata.interval_ms)))
      : 0;

  let nextState: BehaviouralSessionState = existing.behavioural_state;
  let qrOpenDelta = 0;
  let qrReturnDelta = 0;
  let qrRefreshDelta = 0;
  let qrCopyDelta = 0;
  let qrDownloadDelta = 0;
  let instrDelta = 0;
  let visChangeDelta = 0;
  let visIntervalDelta = 0;
  let fgDelta = 0;
  let hiddenDelta = 0;
  let bestEffortExit = 0;
  let setFirstQrAt = '';
  let nextFirstReturnMs = existing.first_return_after_ms;

  switch (params.eventName) {
    case 'donation_form_started':
      if (!isTerminalState && existing.behavioural_state === 'CREATED') {
        nextState = 'FORM_STARTED';
      }
      break;
    case 'qr_session_created':
    case 'donation_session_created':
    case 'qr_rendered':
      if (!isTerminalState && (existing.behavioural_state === 'CREATED' || existing.behavioural_state === 'FORM_STARTED')) {
        nextState = 'QR_GENERATED';
      }
      if (!existing.first_qr_display_at) {
        setFirstQrAt = params.eventTimestamp;
      }
      break;
    case 'qr_page_opened':
    case 'qr_visible':
      qrOpenDelta = params.eventName === 'qr_page_opened' ? 1 : 0;
      visIntervalDelta = params.eventName === 'qr_visible' ? 1 : 0;
      if (!existing.first_qr_display_at) {
        setFirstQrAt = params.eventTimestamp;
      }
      if (!isTerminalState && existing.behavioural_state !== 'UTR_SUBMITTED' && existing.behavioural_state !== 'AWAITING_VERIFICATION') {
        nextState = existing.qr_open_count > 0 && params.eventName === 'qr_page_opened' ? 'QR_RETURNED' : 'QR_VIEWING';
      }
      break;
    case 'qr_visibility_hidden':
      visChangeDelta = 1;
      fgDelta = intervalMs;
      if (!isTerminalState && existing.behavioural_state !== 'UTR_SUBMITTED' && existing.behavioural_state !== 'AWAITING_VERIFICATION') {
        nextState = 'QR_HIDDEN';
      }
      break;
    case 'qr_visibility_restored':
    case 'qr_session_reopened':
    case 'qr_page_return':
      visChangeDelta = params.eventName === 'qr_visibility_restored' ? 1 : 0;
      qrReturnDelta = 1;
      hiddenDelta = intervalMs;
      if (nextFirstReturnMs === null && existing.first_qr_display_at) {
        const diff = Date.parse(params.eventTimestamp) - Date.parse(existing.first_qr_display_at);
        if (Number.isFinite(diff) && diff >= 0) {
          nextFirstReturnMs = diff;
        }
      }
      if (!isTerminalState && existing.behavioural_state !== 'UTR_SUBMITTED' && existing.behavioural_state !== 'AWAITING_VERIFICATION') {
        nextState = 'QR_RETURNED';
      }
      break;
    case 'qr_page_exit':
      fgDelta = intervalMs;
      bestEffortExit = 1;
      if (!isTerminalState && existing.behavioural_state !== 'UTR_SUBMITTED' && existing.behavioural_state !== 'AWAITING_VERIFICATION') {
        nextState = 'POSSIBLY_ABANDONED';
      }
      break;
    case 'qr_refresh_clicked':
      qrRefreshDelta = 1;
      break;
    case 'qr_copy_clicked':
      qrCopyDelta = 1;
      break;
    case 'qr_download_clicked':
      qrDownloadDelta = 1;
      break;
    case 'qr_instructions_opened':
      instrDelta = 1;
      break;
    case 'utr_submitted':
      if (!isTerminalState) {
        nextState = 'AWAITING_VERIFICATION';
      }
      break;
    case 'qr_session_expired':
      if (!isTerminalState) {
        nextState = 'EXPIRED';
      }
      break;
  }

  const newFgMs = existing.foreground_qr_ms + fgDelta;
  const newReturnCount = existing.qr_return_count + qrReturnDelta;
  const newDownloadCount = existing.qr_download_count + qrDownloadDelta;
  const newCopyCount = existing.qr_copy_count + qrCopyDelta;
  const newInstrCount = existing.instructions_open_count + instrDelta;
  const highEngagement =
    newFgMs >= HIGH_ENGAGEMENT_FG_MS ||
    newReturnCount >= 1 ||
    newDownloadCount >= 1 ||
    newCopyCount >= 1 ||
    newInstrCount >= 1 ||
    Boolean(existing.utr_submitted_at);

  db.prepare(
    `
    UPDATE donation_behaviour_sessions
    SET behavioural_state = ?,
        high_engagement_flag = CASE WHEN ? = 1 THEN 1 ELSE high_engagement_flag END,
        first_qr_display_at = COALESCE(NULLIF(first_qr_display_at, ''), NULLIF(?, '')),
        last_activity_at = ?,
        qr_open_count = qr_open_count + ?,
        qr_return_count = qr_return_count + ?,
        qr_refresh_count = qr_refresh_count + ?,
        qr_copy_count = qr_copy_count + ?,
        qr_download_count = qr_download_count + ?,
        instructions_open_count = instructions_open_count + ?,
        visibility_change_count = visibility_change_count + ?,
        visible_intervals_count = visible_intervals_count + ?,
        foreground_qr_ms = foreground_qr_ms + ?,
        hidden_qr_ms = hidden_qr_ms + ?,
        first_return_after_ms = COALESCE(first_return_after_ms, ?),
        best_effort_exit = CASE WHEN ? = 1 THEN 1 ELSE best_effort_exit END,
        updated_at = datetime('now')
    WHERE donation_session_id = ?
  `
  ).run(
    nextState,
    highEngagement ? 1 : 0,
    setFirstQrAt,
    params.eventTimestamp,
    qrOpenDelta,
    qrReturnDelta,
    qrRefreshDelta,
    qrCopyDelta,
    qrDownloadDelta,
    instrDelta,
    visChangeDelta,
    visIntervalDelta,
    fgDelta,
    hiddenDelta,
    nextFirstReturnMs,
    bestEffortExit,
    ref
  );
}

export function ingestAnalyticsEvents(params: {
  visitorId: string;
  sessionId: string;
  sessionToken: string;
  consentState?: unknown;
  events: IncomingAnalyticsEvent[];
}): { ok: boolean; statusCode: number; accepted: number; deduped: number; error?: string } {
  const { visitorId, sessionId, sessionToken, events } = params;
  if (!verifyAnalyticsSessionToken(visitorId, sessionId, sessionToken)) {
    return {
      ok: false,
      statusCode: 403,
      accepted: 0,
      deduped: 0,
      error: 'Invalid or unverified analytics session signature.',
    };
  }

  const sessionRow = db
    .prepare(
      'SELECT session_id, visitor_id, consent_state, referrer_category, utm_campaign, device_category FROM analytics_sessions WHERE session_id = ?'
    )
    .get(sessionId) as
    | {
        session_id: string;
        visitor_id: string;
        consent_state: string;
        referrer_category: string;
        utm_campaign: string;
        device_category: string;
      }
    | undefined;

  if (!sessionRow || sessionRow.visitor_id !== visitorId) {
    return {
      ok: false,
      statusCode: 403,
      accepted: 0,
      deduped: 0,
      error: 'Analytics session binding mismatch.',
    };
  }

  const consent = sanitizeConsentState(params.consentState || sessionRow.consent_state);
  if (consent === 'denied') {
    return { ok: true, statusCode: 200, accepted: 0, deduped: 0 };
  }

  const boundedEvents = events.slice(0, 30);
  let accepted = 0;
  let deduped = 0;

  const insertStmt = db.prepare(
    `
    INSERT OR IGNORE INTO analytics_events (
      event_id, event_name, visitor_id, session_id, donation_session_id,
      event_timestamp, page_path, referrer_category, campaign_id, campaign_slug,
      donation_amount_inr, currency, consent_state, event_schema_version, metadata_json
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'INR', ?, 1, ?)
  `
  );

  db.transaction(() => {
    let latestPath = '';
    let pageViewsDelta = 0;

    for (const rawEv of boundedEvents) {
      if (!rawEv || typeof rawEv !== 'object') continue;
      const eventName = String(rawEv.eventName || '').trim();
      if (!ALLOWED_ANALYTICS_EVENTS.has(eventName)) continue;

      const rawId = String(rawEv.eventId || '').trim();
      const eventId = /^[A-Za-z0-9_-]{8,80}$/.test(rawId)
        ? rawId
        : `evt_${crypto.randomBytes(10).toString('hex')}`;
      const donationSessionId = isValidDonationSessionRef(rawEv.donationSessionId)
        ? rawEv.donationSessionId
        : '';
      const eventTimestamp = sanitizeIsoTimestamp(rawEv.eventTimestamp);
      const pagePath = sanitizePagePath(rawEv.pagePath);
      const refCat =
        typeof rawEv.referrerCategory === 'string' && rawEv.referrerCategory
          ? sanitizeShortTag(rawEv.referrerCategory, 32)
          : sessionRow.referrer_category || 'direct';

      const { campaignId, campaignSlug } = resolveCampaignRef(rawEv.campaignId, rawEv.campaignSlug);
      const amtNum =
        rawEv.donationAmountInr !== null &&
        rawEv.donationAmountInr !== undefined &&
        rawEv.donationAmountInr !== ''
          ? Number(rawEv.donationAmountInr)
          : null;
      const donationAmountInr =
        amtNum !== null && Number.isFinite(amtNum) && amtNum > 0 && amtNum <= 10000000
          ? Math.round(amtNum * 100) / 100
          : null;

      const metadata = sanitizeEventMetadata(rawEv.metadata);

      const res = insertStmt.run(
        eventId,
        eventName,
        visitorId,
        sessionId,
        donationSessionId,
        eventTimestamp,
        pagePath,
        refCat,
        campaignId,
        campaignSlug,
        donationAmountInr,
        consent,
        JSON.stringify(metadata)
      );

      if (res.changes === 0) {
        deduped += 1;
        continue;
      }

      accepted += 1;
      latestPath = pagePath;
      if (eventName === 'page_view' || eventName === 'route_change') {
        pageViewsDelta += 1;
      }

      const day = eventTimestamp.slice(0, 10);
      upsertDailyMetric(day, `event:${eventName}`, campaignSlug || 'all', 1);

      if (donationSessionId) {
        applyBehaviouralEventUpdate({
          donationSessionId,
          visitorId,
          sessionId,
          eventName,
          eventTimestamp,
          campaignId,
          campaignSlug,
          donationAmountInr,
          metadata,
          sessionMeta: {
            referrer_category: sessionRow.referrer_category,
            utm_campaign: sessionRow.utm_campaign,
            device_category: sessionRow.device_category,
          },
        });
      }
    }

    if (accepted > 0) {
      const nextExpiry = new Date(Date.now() + SESSION_TTL_MINUTES * 60 * 1000).toISOString();
      db.prepare(
        `
        UPDATE analytics_sessions
        SET last_activity_at = ?,
            expires_at = ?,
            page_views_count = page_views_count + ?,
            exit_path = COALESCE(NULLIF(?, ''), exit_path)
        WHERE session_id = ?
      `
      ).run(new Date().toISOString(), nextExpiry, pageViewsDelta, latestPath, sessionId);
    }
  })();

  return { ok: true, statusCode: 200, accepted, deduped };
}

/**
 * Backend lifecycle hooks (called strictly non-fatally inside try/catch from donations.ts & admin.ts).
 * Behavioural telemetry NEVER modifies financial status or payment_state.
 */
export function linkDonationCreatedToBehaviour(params: {
  donationId: number;
  receiptNumber: string;
  campaignId: number | null;
  amountPaise: number;
  analyticsContext?: {
    visitorId?: unknown;
    sessionId?: unknown;
    sessionToken?: unknown;
  };
}): void {
  try {
    let verifiedVisitorId = '';
    let verifiedSessionId = '';
    let attributionSource = 'direct';
    let utmCampaign = '';
    let deviceCategory = 'unknown';
    let campaignSlug = '';

    if (params.campaignId) {
      const camp = db.prepare('SELECT slug FROM campaigns WHERE id = ?').get(params.campaignId) as
        | { slug: string }
        | undefined;
      if (camp) campaignSlug = camp.slug;
    }

    const ctx = params.analyticsContext;
    if (
      ctx &&
      isValidVisitorId(ctx.visitorId) &&
      isValidSessionId(ctx.sessionId) &&
      typeof ctx.sessionToken === 'string' &&
      verifyAnalyticsSessionToken(ctx.visitorId, ctx.sessionId, ctx.sessionToken)
    ) {
      verifiedVisitorId = ctx.visitorId;
      verifiedSessionId = ctx.sessionId;
      const ses = db
        .prepare('SELECT referrer_category, utm_campaign, device_category FROM analytics_sessions WHERE session_id = ?')
        .get(verifiedSessionId) as
        | { referrer_category: string; utm_campaign: string; device_category: string }
        | undefined;
      if (ses) {
        attributionSource = ses.referrer_category || 'direct';
        utmCampaign = ses.utm_campaign || '';
        deviceCategory = ses.device_category || 'unknown';
      }
    }

    const nowIso = new Date().toISOString();
    db.prepare(
      `
      INSERT INTO donation_behaviour_sessions (
        donation_session_id, donation_id, visitor_id, session_id, campaign_id, campaign_slug,
        amount_paise, behavioural_state, attribution_source, utm_campaign, first_qr_display_at,
        device_category, last_activity_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, 'QR_GENERATED', ?, ?, ?, ?, ?)
      ON CONFLICT(donation_session_id) DO UPDATE SET
        donation_id = COALESCE(donation_behaviour_sessions.donation_id, excluded.donation_id),
        visitor_id = COALESCE(NULLIF(donation_behaviour_sessions.visitor_id, ''), excluded.visitor_id),
        session_id = COALESCE(NULLIF(donation_behaviour_sessions.session_id, ''), excluded.session_id),
        campaign_id = COALESCE(donation_behaviour_sessions.campaign_id, excluded.campaign_id),
        campaign_slug = COALESCE(NULLIF(donation_behaviour_sessions.campaign_slug, ''), excluded.campaign_slug),
        amount_paise = CASE WHEN donation_behaviour_sessions.amount_paise > 0 THEN donation_behaviour_sessions.amount_paise ELSE excluded.amount_paise END,
        behavioural_state = CASE
          WHEN donation_behaviour_sessions.behavioural_state IN ('CREATED', 'FORM_STARTED') THEN 'QR_GENERATED'
          ELSE donation_behaviour_sessions.behavioural_state
        END,
        first_qr_display_at = COALESCE(NULLIF(donation_behaviour_sessions.first_qr_display_at, ''), excluded.first_qr_display_at),
        updated_at = datetime('now')
    `
    ).run(
      params.receiptNumber,
      params.donationId,
      verifiedVisitorId,
      verifiedSessionId,
      params.campaignId,
      campaignSlug,
      params.amountPaise,
      attributionSource,
      utmCampaign,
      nowIso,
      deviceCategory,
      nowIso
    );
  } catch {
    // Never break payment order creation
  }
}

export function markBehaviourUtrSubmitted(receiptNumber: string): void {
  try {
    const row = db
      .prepare(
        'SELECT donation_session_id, first_qr_display_at, created_at, behavioural_state FROM donation_behaviour_sessions WHERE donation_session_id = ?'
      )
      .get(receiptNumber) as
      | {
          donation_session_id: string;
          first_qr_display_at: string;
          created_at: string;
          behavioural_state: BehaviouralSessionState;
        }
      | undefined;
    if (!row) return;
    if (row.behavioural_state === 'VERIFIED' || row.behavioural_state === 'REJECTED') return;

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const baseTimeStr = row.first_qr_display_at || row.created_at;
    const baseMs = Date.parse(baseTimeStr.includes('T') ? baseTimeStr : baseTimeStr.replace(' ', 'T') + 'Z');
    const timeToUtrMs = Number.isFinite(baseMs) && nowMs >= baseMs ? nowMs - baseMs : null;

    db.prepare(
      `
      UPDATE donation_behaviour_sessions
      SET behavioural_state = 'AWAITING_VERIFICATION',
          high_engagement_flag = 1,
          utr_submitted_at = COALESCE(NULLIF(utr_submitted_at, ''), ?),
          time_to_utr_ms = COALESCE(time_to_utr_ms, ?),
          last_activity_at = ?,
          updated_at = datetime('now')
      WHERE donation_session_id = ?
    `
    ).run(nowIso, timeToUtrMs, nowIso, receiptNumber);
  } catch {
    // Non-fatal
  }
}

export function markBehaviourVerified(receiptNumber: string): void {
  try {
    const row = db
      .prepare('SELECT donation_session_id, utr_submitted_at FROM donation_behaviour_sessions WHERE donation_session_id = ?')
      .get(receiptNumber) as { donation_session_id: string; utr_submitted_at: string } | undefined;
    if (!row) return;

    let timeUtrToVerifiedMs: number | null = null;
    if (row.utr_submitted_at) {
      const utrMs = Date.parse(row.utr_submitted_at);
      if (Number.isFinite(utrMs) && Date.now() >= utrMs) {
        timeUtrToVerifiedMs = Date.now() - utrMs;
      }
    }

    db.prepare(
      `
      UPDATE donation_behaviour_sessions
      SET behavioural_state = 'VERIFIED',
          time_utr_to_verified_ms = COALESCE(time_utr_to_verified_ms, ?),
          last_activity_at = ?,
          updated_at = datetime('now')
      WHERE donation_session_id = ?
    `
    ).run(timeUtrToVerifiedMs, new Date().toISOString(), receiptNumber);
  } catch {
    // Non-fatal
  }
}

export function markBehaviourTerminalState(
  receiptNumber: string,
  paymentState: 'FAILED' | 'CANCELLED' | 'EXPIRED' | 'REFUNDED'
): void {
  try {
    const mapped: BehaviouralSessionState =
      paymentState === 'EXPIRED'
        ? 'EXPIRED'
        : paymentState === 'CANCELLED'
        ? 'ABANDONED'
        : 'REJECTED';

    db.prepare(
      `
      UPDATE donation_behaviour_sessions
      SET behavioural_state = ?,
          last_activity_at = ?,
          updated_at = datetime('now')
      WHERE donation_session_id = ? AND behavioural_state != 'VERIFIED'
    `
    ).run(mapped, new Date().toISOString(), receiptNumber);
  } catch {
    // Non-fatal
  }
}

export interface TimelineEntry {
  timestamp: string;
  source: 'behaviour_event' | 'payment_audit' | 'meta_capi';
  eventName: string;
  pagePath?: string;
  detail: string;
  metadata?: Record<string, unknown>;
}

export function getSessionJourneyTimeline(donationSessionId: string): {
  session: Record<string, unknown> | null;
  donation: Record<string, unknown> | null;
  prediction: Record<string, unknown> | null;
  timeline: TimelineEntry[];
} {
  const cleanRef = String(donationSessionId || '').trim();
  const beh = db
    .prepare('SELECT * FROM donation_behaviour_sessions WHERE donation_session_id = ?')
    .get(cleanRef) as Record<string, unknown> | undefined;

  const donation = db
    .prepare(
      `
      SELECT d.id, d.receipt_number, d.amount_paise, d.currency, d.status, d.payment_state,
             d.payment_gateway, d.created_at, d.verified_at, c.title AS campaign_title, c.slug AS campaign_slug
      FROM donations d
      LEFT JOIN campaigns c ON c.id = d.campaign_id
      WHERE d.receipt_number = ?
    `
    )
    .get(cleanRef) as Record<string, unknown> | undefined;

  const prediction = db
    .prepare('SELECT * FROM donation_behaviour_predictions WHERE donation_session_id = ?')
    .get(cleanRef) as Record<string, unknown> | undefined;

  const timeline: TimelineEntry[] = [];

  // Pull analytics events linked either directly to donation_session_id OR same visitor session prior to donation
  const events = db
    .prepare(
      `
      SELECT event_name, event_timestamp, page_path, donation_amount_inr, metadata_json
      FROM analytics_events
      WHERE donation_session_id = ?
         OR (? != '' AND session_id = ? AND donation_session_id = '')
      ORDER BY event_timestamp ASC, id ASC
      LIMIT 250
    `
    )
    .all(
      cleanRef,
      String(beh?.session_id || ''),
      String(beh?.session_id || '')
    ) as Array<{
    event_name: string;
    event_timestamp: string;
    page_path: string;
    donation_amount_inr: number | null;
    metadata_json: string;
  }>;

  for (const ev of events) {
    let meta: Record<string, unknown> = {};
    try {
      meta = JSON.parse(ev.metadata_json || '{}') as Record<string, unknown>;
    } catch {
      meta = {};
    }
    const amtNote = ev.donation_amount_inr ? ` · ₹${ev.donation_amount_inr}` : '';
    const durNote =
      typeof meta.interval_ms === 'number'
        ? ` · ${Math.round(meta.interval_ms / 1000)}s interval`
        : '';
    timeline.push({
      timestamp: ev.event_timestamp,
      source: 'behaviour_event',
      eventName: ev.event_name,
      pagePath: ev.page_path,
      detail: `${ev.page_path}${amtNote}${durNote}`,
      metadata: meta,
    });
  }

  // Add payment state audit logs (excluding raw UTR or sensitive PII)
  const audits = db
    .prepare(
      `
      SELECT from_state, to_state, actor, reason, created_at
      FROM payment_audit_logs
      WHERE receipt_number = ?
      ORDER BY id ASC
    `
    )
    .all(cleanRef) as Array<{
    from_state: string;
    to_state: string;
    actor: string;
    reason: string;
    created_at: string;
  }>;

  for (const aud of audits) {
    timeline.push({
      timestamp: aud.created_at.includes('T')
        ? aud.created_at
        : aud.created_at.replace(' ', 'T') + 'Z',
      source: 'payment_audit',
      eventName: `payment_state:${aud.to_state}`,
      detail: `${aud.from_state ? `${aud.from_state} → ` : ''}${aud.to_state} (${aud.actor}) — ${aud.reason}`,
    });
  }

  // Add Meta CAPI dispatch records if present
  const capi = db
    .prepare(
      `
      SELECT event_name, event_id, status, attempts, http_status, created_at, sent_at
      FROM meta_capi_events
      WHERE receipt_number = ?
      ORDER BY id ASC
    `
    )
    .all(cleanRef) as Array<{
    event_name: string;
    event_id: string;
    status: string;
    attempts: number;
    http_status: number | null;
    created_at: string;
    sent_at: string | null;
  }>;

  for (const c of capi) {
    const tsRaw = c.sent_at || c.created_at;
    timeline.push({
      timestamp: tsRaw.includes('T') ? tsRaw : tsRaw.replace(' ', 'T') + 'Z',
      source: 'meta_capi',
      eventName: `meta_capi:${c.event_name}`,
      detail: `Status ${c.status} (${c.attempts} attempt${c.attempts === 1 ? '' : 's'}${
        c.http_status ? `, HTTP ${c.http_status}` : ''
      })`,
    });
  }

  timeline.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));

  return {
    session: beh || null,
    donation: donation || null,
    prediction: prediction || null,
    timeline,
  };
}

export function runAnalyticsRetentionCleanup(retentionDays: number): {
  deletedEvents: number;
  deletedExpiredSessions: number;
  retainedDays: number;
} {
  const days = Math.max(7, Math.min(730, Math.round(retentionDays || 90)));
  const cutoffIso = new Date(Date.now() - days * 86400 * 1000).toISOString();

  let deletedEvents = 0;
  let deletedExpiredSessions = 0;

  db.transaction(() => {
    const evRes = db
      .prepare('DELETE FROM analytics_events WHERE event_timestamp < ?')
      .run(cutoffIso);
    deletedEvents = evRes.changes;

    // Delete old analytics_sessions that are older than cutoff and not referenced by active donation behaviour sessions
    const sesRes = db
      .prepare(
        `
        DELETE FROM analytics_sessions
        WHERE last_activity_at < ?
          AND session_id NOT IN (
            SELECT session_id FROM donation_behaviour_sessions WHERE session_id != ''
          )
      `
      )
      .run(cutoffIso);
    deletedExpiredSessions = sesRes.changes;
  })();

  return {
    deletedEvents,
    deletedExpiredSessions,
    retainedDays: days,
  };
}
