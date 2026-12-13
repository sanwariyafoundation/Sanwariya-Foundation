import { isExcludedAdminRoute } from './metaPixel';

export interface AnalyticsSessionContext {
  visitorId: string;
  sessionId: string;
  sessionToken: string;
  expiresAt: number;
  isReturning: boolean;
}

export interface AnalyticsEventInput {
  eventId?: string;
  eventName: string;
  donationSessionId?: string;
  eventTimestamp?: string;
  pagePath?: string;
  campaignId?: number | null;
  campaignSlug?: string | null;
  donationAmountInr?: number | null;
  metadata?: Record<string, string | number | boolean>;
}

const VISITOR_STORAGE_KEY = 'sf_vis_id_v1';
const SESSION_STORAGE_KEY = 'sf_ses_v1';
const SEEN_CAMPAIGNS_KEY = 'sf_seen_campaigns_v1';

let memorySession: AnalyticsSessionContext | null = null;
let bootstrapPromise: Promise<AnalyticsSessionContext | null> | null = null;
let eventQueue: Array<AnalyticsEventInput & { eventId: string; eventTimestamp: string; pagePath: string }> = [];
let flushTimer: number | null = null;

function createEventId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `evt_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
  }
  return `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function readCookie(name: string): string {
  if (typeof document === 'undefined' || !document.cookie) return '';
  const pairs = document.cookie.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx <= 0) continue;
    if (pair.slice(0, idx).trim() === name) {
      try {
        return decodeURIComponent(pair.slice(idx + 1).trim());
      } catch {
        return pair.slice(idx + 1).trim();
      }
    }
  }
  return '';
}

function safeLocalGet(key: string): string {
  try {
    return window.localStorage?.getItem(key) || '';
  } catch {
    return '';
  }
}

function safeLocalSet(key: string, val: string): void {
  try {
    window.localStorage?.setItem(key, val);
  } catch {
    // Ignore private mode / quota errors
  }
}

function safeSessionGet(key: string): string {
  try {
    return window.sessionStorage?.getItem(key) || '';
  } catch {
    return '';
  }
}

function safeSessionSet(key: string, val: string): void {
  try {
    window.sessionStorage?.setItem(key, val);
  } catch {
    // Ignore storage errors
  }
}

function loadStoredSession(): AnalyticsSessionContext | null {
  if (memorySession && memorySession.expiresAt > Date.now() + 30_000) {
    return memorySession;
  }
  if (typeof window === 'undefined') return null;
  const raw = safeSessionGet(SESSION_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as AnalyticsSessionContext;
    if (
      parsed?.visitorId &&
      parsed?.sessionId &&
      parsed?.sessionToken &&
      typeof parsed.expiresAt === 'number' &&
      parsed.expiresAt > Date.now() + 30_000
    ) {
      memorySession = parsed;
      return parsed;
    }
  } catch {
    // Ignore malformed cache
  }
  return null;
}

function saveSession(ctx: AnalyticsSessionContext): void {
  memorySession = ctx;
  safeLocalSet(VISITOR_STORAGE_KEY, ctx.visitorId);
  safeSessionSet(SESSION_STORAGE_KEY, JSON.stringify(ctx));
}

function extractAttributionPayload() {
  if (typeof window === 'undefined') return {};
  const params = new URLSearchParams(window.location.search || '');
  return {
    landingPath: window.location.pathname || '/',
    referrer: typeof document !== 'undefined' ? document.referrer || '' : '',
    utmSource: params.get('utm_source') || '',
    utmMedium: params.get('utm_medium') || '',
    utmCampaign: params.get('utm_campaign') || '',
    utmContent: params.get('utm_content') || '',
    utmTerm: params.get('utm_term') || '',
    fbclid: params.get('fbclid') || '',
    fbp: readCookie('_fbp'),
    fbc: readCookie('_fbc'),
    consentState: 'essential_only',
  };
}

export async function ensureAnalyticsSession(forceRefresh = false): Promise<AnalyticsSessionContext | null> {
  if (typeof window === 'undefined') return null;
  if (isExcludedAdminRoute(window.location?.pathname || '')) return null;

  if (!forceRefresh) {
    const existing = loadStoredSession();
    if (existing) return existing;
    if (bootstrapPromise) return bootstrapPromise;
  }

  bootstrapPromise = (async () => {
    try {
      const storedVis = safeLocalGet(VISITOR_STORAGE_KEY);
      const cached = memorySession;
      const body = {
        visitorId: cached?.visitorId || storedVis || undefined,
        sessionId: !forceRefresh ? cached?.sessionId : undefined,
        sessionToken: !forceRefresh ? cached?.sessionToken : undefined,
        ...extractAttributionPayload(),
      };

      const res = await fetch('/api/analytics/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        visitorId?: string;
        sessionId?: string;
        sessionToken?: string;
        expiresAt?: string;
        isReturning?: boolean;
      };
      if (!data.visitorId || !data.sessionId || !data.sessionToken) return null;

      const parsedExp = data.expiresAt ? Date.parse(data.expiresAt) : Date.now() + 25 * 60_000;
      const ctx: AnalyticsSessionContext = {
        visitorId: data.visitorId,
        sessionId: data.sessionId,
        sessionToken: data.sessionToken,
        expiresAt: Number.isFinite(parsedExp) ? parsedExp : Date.now() + 25 * 60_000,
        isReturning: Boolean(data.isReturning),
      };
      saveSession(ctx);
      return ctx;
    } catch {
      return null;
    } finally {
      bootstrapPromise = null;
    }
  })();

  return bootstrapPromise;
}

export function getAnalyticsSessionContext(): {
  visitorId: string;
  sessionId: string;
  sessionToken: string;
} | undefined {
  const ctx = loadStoredSession();
  if (!ctx) return undefined;
  return {
    visitorId: ctx.visitorId,
    sessionId: ctx.sessionId,
    sessionToken: ctx.sessionToken,
  };
}

function scheduleFlush(): void {
  if (typeof window === 'undefined') return;
  if (flushTimer !== null) return;
  flushTimer = window.setTimeout(() => {
    flushTimer = null;
    void flushAnalyticsEvents(false);
  }, 600);
}

export async function flushAnalyticsEvents(useBeacon = false): Promise<void> {
  if (typeof window === 'undefined' || eventQueue.length === 0) return;
  if (flushTimer !== null) {
    window.clearTimeout(flushTimer);
    flushTimer = null;
  }

  let ctx = loadStoredSession();
  if (!ctx) {
    if (useBeacon) return;
    ctx = await ensureAnalyticsSession();
    if (!ctx) return;
  }

  const batch = eventQueue.splice(0, 25);
  const payload = JSON.stringify({
    visitorId: ctx.visitorId,
    sessionId: ctx.sessionId,
    sessionToken: ctx.sessionToken,
    consentState: 'essential_only',
    events: batch,
  });

  if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const ok = navigator.sendBeacon(
        '/api/analytics/events',
        new Blob([payload], { type: 'text/plain;charset=UTF-8' })
      );
      if (ok) return;
    } catch {
      // Fallback to fetch keepalive
    }
  }

  try {
    const res = await fetch('/api/analytics/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    });
    if (res.status === 403 && !useBeacon) {
      // Single session refresh retry on expiry/server secret rotation
      const renewed = await ensureAnalyticsSession(true);
      if (renewed) {
        await fetch('/api/analytics/events', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            visitorId: renewed.visitorId,
            sessionId: renewed.sessionId,
            sessionToken: renewed.sessionToken,
            consentState: 'essential_only',
            events: batch,
          }),
          keepalive: true,
        }).catch(() => undefined);
      }
    }
  } catch {
    // Non-blocking: silently drop on offline/network issues
  }
}

export function trackAnalyticsEvent(
  eventName: string,
  opts?: {
    donationSessionId?: string;
    pagePath?: string;
    campaignId?: number | null;
    campaignSlug?: string | null;
    donationAmountInr?: number | null;
    metadata?: Record<string, string | number | boolean>;
    immediate?: boolean;
    useBeacon?: boolean;
  }
): void {
  if (typeof window === 'undefined') return;
  const currentPath = opts?.pagePath || window.location?.pathname || '/';
  if (isExcludedAdminRoute(currentPath)) return;

  eventQueue.push({
    eventId: createEventId(),
    eventName,
    donationSessionId: opts?.donationSessionId,
    eventTimestamp: new Date().toISOString(),
    pagePath: currentPath.split('?')[0].split('#')[0] || '/',
    campaignId: opts?.campaignId ?? null,
    campaignSlug: opts?.campaignSlug ?? null,
    donationAmountInr:
      opts?.donationAmountInr !== undefined && opts?.donationAmountInr !== null && Number.isFinite(opts.donationAmountInr)
        ? Number(opts.donationAmountInr)
        : null,
    metadata: opts?.metadata,
  });

  if (opts?.useBeacon || opts?.immediate || eventQueue.length >= 10) {
    void flushAnalyticsEvents(Boolean(opts?.useBeacon));
  } else {
    scheduleFlush();
  }
}

export function trackCampaignVisitStatus(slug: string): { isReturnVisit: boolean } {
  if (typeof window === 'undefined' || !slug) return { isReturnVisit: false };
  try {
    const raw = safeLocalGet(SEEN_CAMPAIGNS_KEY);
    const list = raw ? (JSON.parse(raw) as string[]) : [];
    const seen = Array.isArray(list) ? list : [];
    const already = seen.includes(slug);
    if (!already) {
      safeLocalSet(SEEN_CAMPAIGNS_KEY, JSON.stringify([...seen.slice(-24), slug]));
    }
    return { isReturnVisit: already };
  } catch {
    return { isReturnVisit: false };
  }
}

/**
 * Tracks exact foreground/background intervals while the donor views the dynamic UPI QR page.
 * Captures app-switching (PhonePe/GPay/Paytm) returns and best-effort exits without disturbing UI.
 */
export function startQrVisibilityTracker(params: {
  donationSessionId: string;
  campaignSlug?: string | null;
  amountInr?: number | null;
}): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !params.donationSessionId) {
    return () => undefined;
  }

  let visibleSinceMs: number | null = document.visibilityState === 'visible' ? Date.now() : null;
  let hiddenSinceMs: number | null = document.visibilityState === 'hidden' ? Date.now() : null;
  let exited = false;

  if (visibleSinceMs !== null) {
    trackAnalyticsEvent('qr_visible', {
      donationSessionId: params.donationSessionId,
      campaignSlug: params.campaignSlug,
      donationAmountInr: params.amountInr,
      metadata: { visibility_state: 'visible' },
    });
  }

  const onVisibilityChange = () => {
    const now = Date.now();
    if (document.visibilityState === 'hidden') {
      const fgInterval = visibleSinceMs !== null ? Math.max(0, now - visibleSinceMs) : 0;
      visibleSinceMs = null;
      hiddenSinceMs = now;
      trackAnalyticsEvent('qr_visibility_hidden', {
        donationSessionId: params.donationSessionId,
        campaignSlug: params.campaignSlug,
        donationAmountInr: params.amountInr,
        metadata: { interval_ms: fgInterval, visibility_state: 'hidden' },
        useBeacon: true,
      });
    } else if (document.visibilityState === 'visible') {
      const hiddenInterval = hiddenSinceMs !== null ? Math.max(0, now - hiddenSinceMs) : 0;
      hiddenSinceMs = null;
      visibleSinceMs = now;
      trackAnalyticsEvent('qr_visibility_restored', {
        donationSessionId: params.donationSessionId,
        campaignSlug: params.campaignSlug,
        donationAmountInr: params.amountInr,
        metadata: { interval_ms: hiddenInterval, visibility_state: 'visible' },
        immediate: true,
      });
    }
  };

  const onPageHide = (e: PageTransitionEvent) => {
    if (exited) return;
    exited = true;
    const now = Date.now();
    const fgInterval = visibleSinceMs !== null ? Math.max(0, now - visibleSinceMs) : 0;
    visibleSinceMs = null;
    trackAnalyticsEvent('qr_page_exit', {
      donationSessionId: params.donationSessionId,
      campaignSlug: params.campaignSlug,
      donationAmountInr: params.amountInr,
      metadata: { interval_ms: fgInterval, is_bfcache: Boolean(e.persisted) },
      useBeacon: true,
    });
  };

  const onPageShow = (e: PageTransitionEvent) => {
    if (e.persisted) {
      exited = false;
      visibleSinceMs = Date.now();
      trackAnalyticsEvent('qr_page_return', {
        donationSessionId: params.donationSessionId,
        campaignSlug: params.campaignSlug,
        donationAmountInr: params.amountInr,
        metadata: { is_bfcache: true },
        immediate: true,
      });
    }
  };

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('pageshow', onPageShow);

  return () => {
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', onPageHide);
    window.removeEventListener('pageshow', onPageShow);
    if (!exited && visibleSinceMs !== null) {
      const fgInterval = Math.max(0, Date.now() - visibleSinceMs);
      trackAnalyticsEvent('qr_page_exit', {
        donationSessionId: params.donationSessionId,
        campaignSlug: params.campaignSlug,
        donationAmountInr: params.amountInr,
        metadata: { interval_ms: fgInterval, visibility_state: 'unmount' },
        useBeacon: true,
      });
    }
  };
}
