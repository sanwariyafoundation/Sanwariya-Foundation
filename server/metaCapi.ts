import crypto from 'crypto';
import type { Request } from 'express';
import { db } from './db.ts';
import {
  claimSharedDispatchLock,
  finalizeSharedDispatchLock,
  getSharedIdempotencyCapabilities,
  type SharedBackendType,
} from './idempotencyStore.ts';
import { getClientIp, sanitizeUrl } from './security.ts';

export const DEFAULT_META_PIXEL_ID = '29529943619990963';
export const DEFAULT_META_GRAPH_API_VERSION = 'v22.0';
export const META_GRAPH_API_VERSION = DEFAULT_META_GRAPH_API_VERSION;
const CAPI_TIMEOUT_MS = 3500;
const CAPI_MAX_ATTEMPTS = 2;
const LOCAL_LOCK_LEASE_SECONDS = 35;

export function getMetaPixelId(): string {
  const configured = String(process.env.META_PIXEL_ID || '').trim();
  return /^\d{8,25}$/.test(configured) ? configured : DEFAULT_META_PIXEL_ID;
}

export function getMetaGraphApiVersion(): string {
  const configured = String(process.env.META_GRAPH_API_VERSION || '').trim();
  return /^v\d{2}\.\d+$/.test(configured) ? configured : DEFAULT_META_GRAPH_API_VERSION;
}

export function getMetaCapiEnvStatus(): {
  pixelId: string;
  graphApiVersion: string;
  capiTokenConfigured: boolean;
  testEventCodeConfigured: boolean;
  capiPersistenceStatus: {
    backend: SharedBackendType;
    persistentAcrossInstances: boolean;
  };
} {
  return {
    pixelId: getMetaPixelId(),
    graphApiVersion: getMetaGraphApiVersion(),
    capiTokenConfigured: Boolean(String(process.env.META_CAPI_ACCESS_TOKEN || '').trim()),
    testEventCodeConfigured: Boolean(String(process.env.META_TEST_EVENT_CODE || '').trim()),
    capiPersistenceStatus: getSharedIdempotencyCapabilities(),
  };
}

/**
 * Produces an opaque, deterministic, non-reversible event_id for browser Pixel + server CAPI
 * deduplication without exposing raw internal receipt numbers to Meta.
 */
export function buildDonateEventId(receiptNumber: string): string {
  const clean = String(receiptNumber || '').trim();
  if (!clean) return '';
  const digest = crypto
    .createHash('sha256')
    .update(`sf_meta_donate_v1:${clean}`)
    .digest('hex')
    .slice(0, 24);
  return `sf_donate_${digest}`;
}

function parseCookieValue(cookieHeader: string | undefined, name: string): string {
  if (!cookieHeader) return '';
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return '';
}

function sanitizeFbp(raw: unknown): string {
  const s = String(raw || '').trim();
  return /^fb\.\d+\.\d+\.\d{1,30}$/.test(s) ? s.slice(0, 120) : '';
}

function sanitizeFbc(raw: unknown): string {
  const s = String(raw || '').trim();
  return /^fb\.\d+\.\d+\.[A-Za-z0-9._-]{1,160}$/.test(s) ? s.slice(0, 220) : '';
}

/**
 * Strips query parameters (?ref=...&token=...) and URL fragments before sharing with Meta.
 */
function sanitizeEventSourceUrl(raw: unknown, fallbackOrigin?: string): string {
  const candidate = sanitizeUrl(String(raw || '').trim());
  const tryStripQuery = (input: string): string => {
    try {
      const parsed = new URL(input);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return `${parsed.origin}${parsed.pathname}`.slice(0, 500);
      }
    } catch {
      // Ignore malformed URLs
    }
    return '';
  };

  if (candidate && (candidate.startsWith('https://') || candidate.startsWith('http://'))) {
    const stripped = tryStripQuery(candidate);
    if (stripped) return stripped;
  }

  if (fallbackOrigin && (fallbackOrigin.startsWith('https://') || fallbackOrigin.startsWith('http://'))) {
    const base = tryStripQuery(fallbackOrigin);
    if (base) return `${base.replace(/\/+$/, '')}/donate`.slice(0, 500);
  }
  return '';
}

export function extractTrackingContextFromRequest(req: Request): {
  clientIp: string;
  userAgent: string;
  fbp: string;
  fbc: string;
  eventSourceUrl: string;
} {
  const rawIp = getClientIp(req);
  const clientIp = rawIp && rawIp !== 'unknown' ? rawIp.slice(0, 90) : '';
  const userAgent = String(req.headers['user-agent'] || '').trim().slice(0, 512);
  const cookieHeader = typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined;
  const metaBody =
    req.body && typeof req.body === 'object' && req.body.metaContext && typeof req.body.metaContext === 'object'
      ? (req.body.metaContext as Record<string, unknown>)
      : {};

  const fbp = sanitizeFbp(metaBody.fbp) || sanitizeFbp(parseCookieValue(cookieHeader, '_fbp'));
  const fbc = sanitizeFbc(metaBody.fbc) || sanitizeFbc(parseCookieValue(cookieHeader, '_fbc'));

  const headerReferer = String(req.headers.referer || '').trim();
  const eventSourceUrl = sanitizeEventSourceUrl(metaBody.eventSourceUrl || headerReferer);

  return {
    clientIp,
    userAgent,
    fbp,
    fbc,
    eventSourceUrl,
  };
}

export function saveDonationTrackingContext(donationId: number, req: Request): void {
  try {
    const ctx = extractTrackingContextFromRequest(req);
    db.prepare(
      `
      INSERT INTO donation_tracking_context (
        donation_id, client_ip, user_agent, fbp, fbc, event_source_url
      )
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(donation_id) DO UPDATE SET
        client_ip = COALESCE(NULLIF(excluded.client_ip, ''), donation_tracking_context.client_ip),
        user_agent = COALESCE(NULLIF(excluded.user_agent, ''), donation_tracking_context.user_agent),
        fbp = COALESCE(NULLIF(excluded.fbp, ''), donation_tracking_context.fbp),
        fbc = COALESCE(NULLIF(excluded.fbc, ''), donation_tracking_context.fbc),
        event_source_url = COALESCE(NULLIF(excluded.event_source_url, ''), donation_tracking_context.event_source_url)
    `
    ).run(donationId, ctx.clientIp, ctx.userAgent, ctx.fbp, ctx.fbc, ctx.eventSourceUrl);
  } catch {
    // Non-fatal: attribution storage must never break donation creation or verification
  }
}

interface VerifiedDonationCapiRow {
  id: number;
  receipt_number: string;
  amount_paise: number;
  currency: string;
  status: string;
  payment_state: string;
  verified_at: string | null;
  campaign_slug: string | null;
  campaign_title: string | null;
  client_ip: string | null;
  user_agent: string | null;
  fbp: string | null;
  fbc: string | null;
  event_source_url: string | null;
}

function parseSqlOrIsoUnixSeconds(timestamp: string | null | undefined): number {
  if (!timestamp) return Math.floor(Date.now() / 1000);
  const normalized = timestamp.includes('T') ? timestamp : timestamp.replace(' ', 'T') + 'Z';
  const parsedMs = Date.parse(normalized);
  if (!Number.isFinite(parsedMs)) return Math.floor(Date.now() / 1000);
  const nowSec = Math.floor(Date.now() / 1000);
  const sec = Math.floor(parsedMs / 1000);
  // Meta CAPI rejects event_time in the future or older than 7 days
  if (sec > nowSec) return nowSec;
  if (nowSec - sec > 6 * 86400) return nowSec;
  return sec;
}

export interface MetaCapiDispatchResult {
  ok: boolean;
  status: 'sent' | 'failed' | 'skipped_unconfigured' | 'skipped_unverified' | 'in_flight';
  eventId: string;
  idempotent?: boolean;
  backend?: SharedBackendType;
  httpStatus?: number | null;
  fbtraceId?: string;
  error?: string;
}

/**
 * Dispatches a strictly verified Donate event to Meta Conversions API.
 * - Never sends unverified, pending, failed, cancelled, expired, or refunded donations.
 * - Never sends sensitive donor PII (PAN, bank/UPI details, email, phone, notes) or raw receipt numbers.
 * - Strips query parameters from event_source_url so access tokens never leak to Meta.
 * - Uses shared persistent lock (Netlify Blobs / Upstash Redis) + atomic SQLite lease
 *   to prevent duplicate dispatches across concurrent requests, serverless instances, or restarts.
 * - Deduplicates with browser Meta Pixel via opaque deterministic `event_id` (`sf_donate_<sha256_prefix>`).
 */
export async function dispatchMetaDonateForDonation(
  donationId: number,
  options?: { fetchImpl?: typeof fetch }
): Promise<MetaCapiDispatchResult> {
  let eventId = '';
  let sharedKey = '';
  let sharedClaimToken: string | undefined;
  let sharedEtag: string | undefined;
  let localLeaseAcquired = false;
  let receiptNumberForError = '';

  try {
    const row = db
      .prepare(
        `
        SELECT
          d.id, d.receipt_number, d.amount_paise, d.currency, d.status, d.payment_state, d.verified_at,
          c.slug AS campaign_slug, c.title AS campaign_title,
          dtc.client_ip, dtc.user_agent, dtc.fbp, dtc.fbc, dtc.event_source_url
        FROM donations d
        LEFT JOIN campaigns c ON c.id = d.campaign_id
        LEFT JOIN donation_tracking_context dtc ON dtc.donation_id = d.id
        WHERE d.id = ?
      `
      )
      .get(donationId) as VerifiedDonationCapiRow | undefined;

    if (!row || row.status !== 'verified' || row.payment_state !== 'SUCCESS') {
      return {
        ok: false,
        status: 'skipped_unverified',
        eventId: row ? buildDonateEventId(row.receipt_number) : '',
      };
    }

    receiptNumberForError = row.receipt_number;
    eventId = buildDonateEventId(row.receipt_number);
    sharedKey = `capi:donate:${eventId}`;

    const existing = db
      .prepare(
        'SELECT id, status, attempts, http_status, fbtrace_id FROM meta_capi_events WHERE event_id = ?'
      )
      .get(eventId) as
      | {
          id: number;
          status: string;
          attempts: number;
          http_status: number | null;
          fbtrace_id: string;
        }
      | undefined;

    if (existing && existing.status === 'sent') {
      return {
        ok: true,
        status: 'sent',
        eventId,
        idempotent: true,
        backend: getSharedIdempotencyCapabilities().backend,
        httpStatus: existing.http_status,
        fbtraceId: existing.fbtrace_id,
      };
    }

    const pixelId = getMetaPixelId();
    const graphApiVersion = getMetaGraphApiVersion();
    const accessToken = String(process.env.META_CAPI_ACCESS_TOKEN || '').trim();
    const testEventCode = String(process.env.META_TEST_EVENT_CODE || '').trim();

    const valueRupees = Number((row.amount_paise / 100).toFixed(2));
    const currency = String(row.currency || 'INR').toUpperCase();
    const contentId = row.campaign_slug || 'general-charitable-fund';
    const contentName = row.campaign_title || 'Sanwariya Foundation General Fund';
    const eventTime = parseSqlOrIsoUnixSeconds(row.verified_at);

    const userData: Record<string, unknown> = {};
    if (row.client_ip && row.client_ip !== 'unknown') {
      userData.client_ip_address = row.client_ip;
    }
    if (row.user_agent) {
      userData.client_user_agent = row.user_agent;
    }
    if (row.fbp) {
      userData.fbp = row.fbp;
    }
    if (row.fbc) {
      userData.fbc = row.fbc;
    }

    const fallbackSiteUrl = String(process.env.URL || process.env.APP_URL || '').trim();
    const eventSourceUrl =
      sanitizeEventSourceUrl(row.event_source_url, fallbackSiteUrl) ||
      'https://sanwariyafoundation.org/donate';

    const eventPayload: Record<string, unknown> = {
      event_name: 'Donate',
      event_time: eventTime,
      event_id: eventId,
      action_source: 'website',
      event_source_url: eventSourceUrl,
      user_data: userData,
      custom_data: {
        currency,
        value: valueRupees,
        content_type: 'product',
        content_ids: [contentId],
        content_name: contentName,
        contents: [
          {
            id: contentId,
            quantity: 1,
            item_price: valueRupees,
          },
        ],
      },
    };

    const requestBody: Record<string, unknown> = {
      data: [eventPayload],
    };
    if (testEventCode) {
      requestBody.test_event_code = testEventCode;
    }

    const sanitizedPayloadJson = JSON.stringify(requestBody);

    // Ensure local SQLite tracking row exists before claiming leases
    db.prepare(
      `
      INSERT OR IGNORE INTO meta_capi_events (
        donation_id, receipt_number, event_name, event_id, status, attempts, payload_sanitized_json, locked_until
      )
      VALUES (?, ?, 'Donate', ?, 'pending', 0, ?, '')
    `
    ).run(row.id, row.receipt_number, eventId, sanitizedPayloadJson);

    // Step 1: Acquire persistent cross-instance distributed lock (Netlify Blobs / Upstash Redis)
    const sharedClaim = await claimSharedDispatchLock({
      key: sharedKey,
      receiptNumber: row.receipt_number,
      eventName: 'Donate',
    });

    if (!sharedClaim.acquired) {
      if (sharedClaim.reason === 'already_sent') {
        const syncedHttp = sharedClaim.existing?.httpStatus ?? 200;
        const syncedTrace = sharedClaim.existing?.fbtraceId ?? '';
        const syncedSentAt = sharedClaim.existing?.sentAt || new Date().toISOString();
        db.prepare(
          `
          UPDATE meta_capi_events
          SET status = 'sent',
              http_status = COALESCE(http_status, ?),
              fbtrace_id = COALESCE(NULLIF(fbtrace_id, ''), ?),
              last_error = '',
              locked_until = '',
              sent_at = COALESCE(sent_at, ?),
              updated_at = datetime('now')
          WHERE event_id = ? AND status != 'sent'
        `
        ).run(syncedHttp, syncedTrace, syncedSentAt, eventId);

        return {
          ok: true,
          status: 'sent',
          eventId,
          idempotent: true,
          backend: sharedClaim.backend,
          httpStatus: syncedHttp,
          fbtraceId: syncedTrace,
        };
      }

      return {
        ok: false,
        status: 'in_flight',
        eventId,
        idempotent: true,
        backend: sharedClaim.backend,
        error: 'CAPI Donate event dispatch is currently in progress.',
      };
    }

    sharedClaimToken = sharedClaim.claimToken;
    sharedEtag = sharedClaim.etag;

    // Step 2: Acquire synchronous SQLite row lease before any HTTP call (guards same-instance races)
    const nowIso = new Date().toISOString();
    const lockUntilIso = new Date(Date.now() + LOCAL_LOCK_LEASE_SECONDS * 1000).toISOString();
    const localClaim = db
      .prepare(
        `
        UPDATE meta_capi_events
        SET status = CASE WHEN status IN ('failed', 'skipped_unconfigured') THEN 'pending' ELSE status END,
            locked_until = ?,
            payload_sanitized_json = ?,
            updated_at = datetime('now')
        WHERE event_id = ?
          AND status != 'sent'
          AND (locked_until = '' OR locked_until <= ?)
      `
      )
      .run(lockUntilIso, sanitizedPayloadJson, eventId, nowIso);

    if (localClaim.changes === 0) {
      const latestLocal = db
        .prepare('SELECT status, http_status, fbtrace_id FROM meta_capi_events WHERE event_id = ?')
        .get(eventId) as
        | { status: string; http_status: number | null; fbtrace_id: string }
        | undefined;

      if (latestLocal?.status === 'sent') {
        await finalizeSharedDispatchLock({
          key: sharedKey,
          claimToken: sharedClaimToken,
          etag: sharedEtag,
          status: 'sent',
          receiptNumber: row.receipt_number,
          eventName: 'Donate',
          httpStatus: latestLocal.http_status,
          fbtraceId: latestLocal.fbtrace_id,
        });
        return {
          ok: true,
          status: 'sent',
          eventId,
          idempotent: true,
          backend: sharedClaim.backend,
          httpStatus: latestLocal.http_status,
          fbtraceId: latestLocal.fbtrace_id,
        };
      }

      return {
        ok: false,
        status: 'in_flight',
        eventId,
        idempotent: true,
        backend: sharedClaim.backend,
        error: 'Concurrent CAPI dispatch already holds the local lock.',
      };
    }

    localLeaseAcquired = true;

    if (!accessToken) {
      const unconfiguredMsg = 'META_CAPI_ACCESS_TOKEN is not configured on the server.';
      db.prepare(
        `
        UPDATE meta_capi_events
        SET status = 'skipped_unconfigured',
            last_error = ?,
            locked_until = '',
            updated_at = datetime('now')
        WHERE event_id = ? AND status != 'sent'
      `
      ).run(unconfiguredMsg, eventId);

      await finalizeSharedDispatchLock({
        key: sharedKey,
        claimToken: sharedClaimToken,
        etag: sharedEtag,
        status: 'skipped_unconfigured',
        receiptNumber: row.receipt_number,
        eventName: 'Donate',
        lastError: unconfiguredMsg,
      });

      return {
        ok: false,
        status: 'skipped_unconfigured',
        eventId,
        backend: sharedClaim.backend,
        error: unconfiguredMsg,
      };
    }

    const fetchFn = options?.fetchImpl || globalThis.fetch;
    const graphEndpoint = `https://graph.facebook.com/${graphApiVersion}/${encodeURIComponent(
      pixelId
    )}/events`;

    let lastHttpStatus: number | null = null;
    let lastError = '';
    let fbtraceId = '';
    let attemptsExecuted = 0;

    for (let attempt = 1; attempt <= CAPI_MAX_ATTEMPTS; attempt++) {
      attemptsExecuted = attempt;
      const controller = new AbortController();
      const timeoutHandle = setTimeout(() => controller.abort(), CAPI_TIMEOUT_MS);
      try {
        const response = await fetchFn(graphEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: sanitizedPayloadJson,
          signal: controller.signal,
        });
        clearTimeout(timeoutHandle);

        lastHttpStatus = response.status;
        let parsedBody: {
          events_received?: number;
          fbtrace_id?: string;
          error?: { message?: string; code?: number };
        } = {};
        try {
          parsedBody = (await response.json()) as typeof parsedBody;
        } catch {
          parsedBody = {};
        }

        fbtraceId = String(parsedBody.fbtrace_id || '').slice(0, 120);

        if (response.ok && (!parsedBody.error || Number(parsedBody.events_received || 0) >= 1)) {
          db.prepare(
            `
            UPDATE meta_capi_events
            SET status = 'sent',
                attempts = attempts + ?,
                http_status = ?,
                fbtrace_id = ?,
                last_error = '',
                locked_until = '',
                sent_at = datetime('now'),
                updated_at = datetime('now')
            WHERE event_id = ?
          `
          ).run(attemptsExecuted, lastHttpStatus, fbtraceId, eventId);

          await finalizeSharedDispatchLock({
            key: sharedKey,
            claimToken: sharedClaimToken,
            etag: sharedEtag,
            status: 'sent',
            receiptNumber: row.receipt_number,
            eventName: 'Donate',
            attemptsDelta: attemptsExecuted,
            httpStatus: lastHttpStatus,
            fbtraceId,
          });

          return {
            ok: true,
            status: 'sent',
            eventId,
            backend: sharedClaim.backend,
            httpStatus: lastHttpStatus,
            fbtraceId,
          };
        }

        lastError = String(
          parsedBody.error?.message || `Meta CAPI returned HTTP ${response.status}`
        )
          .replace(accessToken, '[REDACTED]')
          .slice(0, 500);

        // Retry only on transient HTTP 429 or 5xx
        if (response.status < 500 && response.status !== 429) {
          db.prepare(
            `
            UPDATE meta_capi_events
            SET status = 'failed',
                attempts = attempts + ?,
                http_status = ?,
                fbtrace_id = ?,
                last_error = ?,
                locked_until = '',
                updated_at = datetime('now')
            WHERE event_id = ?
          `
          ).run(attemptsExecuted, lastHttpStatus, fbtraceId, lastError, eventId);

          await finalizeSharedDispatchLock({
            key: sharedKey,
            claimToken: sharedClaimToken,
            etag: sharedEtag,
            status: 'failed',
            receiptNumber: row.receipt_number,
            eventName: 'Donate',
            attemptsDelta: attemptsExecuted,
            httpStatus: lastHttpStatus,
            fbtraceId,
            lastError,
          });

          return {
            ok: false,
            status: 'failed',
            eventId,
            backend: sharedClaim.backend,
            httpStatus: lastHttpStatus,
            fbtraceId,
            error: lastError,
          };
        }
      } catch (err) {
        clearTimeout(timeoutHandle);
        lastError = (err instanceof Error ? err.message : 'Meta CAPI network request failed')
          .replace(accessToken, '[REDACTED]')
          .slice(0, 500);
      }

      if (attempt < CAPI_MAX_ATTEMPTS) {
        await new Promise((resolve) => setTimeout(resolve, 350));
      }
    }

    db.prepare(
      `
      UPDATE meta_capi_events
      SET status = 'failed',
          attempts = attempts + ?,
          http_status = ?,
          fbtrace_id = ?,
          last_error = ?,
          locked_until = '',
          updated_at = datetime('now')
      WHERE event_id = ?
    `
    ).run(attemptsExecuted || CAPI_MAX_ATTEMPTS, lastHttpStatus, fbtraceId, lastError, eventId);

    await finalizeSharedDispatchLock({
      key: sharedKey,
      claimToken: sharedClaimToken,
      etag: sharedEtag,
      status: 'failed',
      receiptNumber: row.receipt_number,
      eventName: 'Donate',
      attemptsDelta: attemptsExecuted || CAPI_MAX_ATTEMPTS,
      httpStatus: lastHttpStatus,
      fbtraceId,
      lastError,
    });

    return {
      ok: false,
      status: 'failed',
      eventId,
      backend: sharedClaim.backend,
      httpStatus: lastHttpStatus,
      fbtraceId,
      error: lastError,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Internal Meta CAPI dispatch failure';
    console.error('Meta CAPI dispatch error:', errMsg);
    if (localLeaseAcquired && eventId) {
      try {
        db.prepare(
          `
          UPDATE meta_capi_events
          SET status = CASE WHEN status = 'sent' THEN 'sent' ELSE 'failed' END,
              last_error = ?,
              locked_until = '',
              updated_at = datetime('now')
          WHERE event_id = ?
        `
        ).run(errMsg.slice(0, 500), eventId);
      } catch {
        // ignore cleanup error
      }
    }
    if (sharedClaimToken && sharedKey) {
      await finalizeSharedDispatchLock({
        key: sharedKey,
        claimToken: sharedClaimToken,
        etag: sharedEtag,
        status: 'failed',
        receiptNumber: receiptNumberForError || undefined,
        eventName: 'Donate',
        lastError: errMsg.slice(0, 500),
      }).catch(() => undefined);
    }
    return {
      ok: false,
      status: 'failed',
      eventId,
      error: 'Internal Meta CAPI dispatch failure',
    };
  }
}
