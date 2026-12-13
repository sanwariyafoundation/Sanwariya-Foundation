export const META_PIXEL_ID = '29529943619990963';
export const META_CURRENCY = 'INR';

type FbqFn = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[];
  push?: (...args: unknown[]) => void;
  loaded?: boolean;
  version?: string;
  disablePushState?: boolean;
};

declare global {
  interface Window {
    fbq?: FbqFn;
    _fbq?: FbqFn;
    __sfMetaPixelInitialized?: boolean;
    __sfMetaPixelLastPage?: string;
  }
}

const firedDonateEventIds = new Set<string>();
const DONATE_STORAGE_PREFIX = 'sf_meta_donate:';

function getFbq(): FbqFn | null {
  if (typeof window === 'undefined') return null;
  return typeof window.fbq === 'function' ? window.fbq : null;
}

export function isExcludedAdminRoute(pathname: string): boolean {
  const clean = String(pathname || '').trim();
  return clean === '/admin' || clean.startsWith('/admin/');
}

export function ensureMetaPixelInitialized(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (isExcludedAdminRoute(window.location?.pathname || '')) return;
  if (window.__sfMetaPixelInitialized && typeof window.fbq === 'function') return;

  if (typeof window.fbq !== 'function') {
    const n: FbqFn = function (...args: unknown[]) {
      if (n.callMethod) {
        n.callMethod(...args);
      } else {
        n.queue?.push(args);
      }
    };
    if (!window._fbq) window._fbq = n;
    n.push = n;
    n.loaded = true;
    n.version = '2.0';
    n.queue = [];
    n.disablePushState = true;
    window.fbq = n;

    const existingScript = document.querySelector(
      'script[src*="connect.facebook.net/en_US/fbevents.js"]'
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      const firstScript = document.getElementsByTagName('script')[0];
      if (firstScript?.parentNode) {
        firstScript.parentNode.insertBefore(script, firstScript);
      } else {
        document.head.appendChild(script);
      }
    }
  } else {
    window.fbq.disablePushState = true;
  }

  if (!window.__sfMetaPixelInitialized) {
    window.fbq('init', META_PIXEL_ID);
    window.__sfMetaPixelInitialized = true;
  }
}

export function trackPageView(pathname: string, search = ''): boolean {
  if (typeof window === 'undefined') return false;
  if (isExcludedAdminRoute(pathname)) return false;

  ensureMetaPixelInitialized();
  const fullPath = `${pathname || '/'}${search || ''}`;
  if (window.__sfMetaPixelLastPage === fullPath) {
    return false;
  }
  window.__sfMetaPixelLastPage = fullPath;

  const fbq = getFbq();
  if (!fbq) return false;
  fbq('track', 'PageView');
  return true;
}

export function trackViewContent(params: {
  contentName: string;
  contentIds: string[];
  contentCategory?: string;
  contentType?: 'product' | 'product_group';
}): void {
  if (typeof window === 'undefined') return;
  if (isExcludedAdminRoute(window.location?.pathname || '')) return;
  ensureMetaPixelInitialized();
  const fbq = getFbq();
  if (!fbq) return;

  const payload: Record<string, unknown> = {
    content_name: params.contentName,
    content_ids: params.contentIds,
    content_type: params.contentType || 'product',
  };
  if (params.contentCategory) {
    payload.content_category = params.contentCategory;
  }
  fbq('track', 'ViewContent', payload);
}

export function trackInitiateCheckout(params: {
  valueRupees: number;
  contentIds: string[];
  contentName: string;
}): void {
  if (typeof window === 'undefined') return;
  if (isExcludedAdminRoute(window.location?.pathname || '')) return;
  if (!Number.isFinite(params.valueRupees) || params.valueRupees <= 0) return;

  ensureMetaPixelInitialized();
  const fbq = getFbq();
  if (!fbq) return;

  fbq('track', 'InitiateCheckout', {
    value: Number(params.valueRupees.toFixed(2)),
    currency: META_CURRENCY,
    content_ids: params.contentIds,
    content_name: params.contentName,
    content_type: 'product',
    num_items: 1,
  });
}

function hasDonationAlreadyFired(eventId: string): boolean {
  if (firedDonateEventIds.has(eventId)) return true;
  if (typeof window === 'undefined') return false;
  try {
    if (window.localStorage?.getItem(`${DONATE_STORAGE_PREFIX}${eventId}`) === '1') {
      return true;
    }
  } catch {
    // Ignore storage access errors
  }
  try {
    if (window.sessionStorage?.getItem(`${DONATE_STORAGE_PREFIX}${eventId}`) === '1') {
      return true;
    }
  } catch {
    // Ignore storage access errors
  }
  return false;
}

function markDonationFired(eventId: string): void {
  firedDonateEventIds.add(eventId);
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.setItem(`${DONATE_STORAGE_PREFIX}${eventId}`, '1');
  } catch {
    // Ignore quota/security errors
  }
  try {
    window.sessionStorage?.setItem(`${DONATE_STORAGE_PREFIX}${eventId}`, '1');
  } catch {
    // Ignore quota/security errors
  }
}

export function trackVerifiedDonation(params: {
  eventId: string;
  valueRupees: number;
  contentIds: string[];
  contentName: string;
}): boolean {
  if (typeof window === 'undefined') return false;
  if (isExcludedAdminRoute(window.location?.pathname || '')) return false;
  const eventId = String(params.eventId || '').trim();
  if (!eventId || !Number.isFinite(params.valueRupees) || params.valueRupees <= 0) {
    return false;
  }
  if (hasDonationAlreadyFired(eventId)) {
    return false;
  }

  ensureMetaPixelInitialized();
  const fbq = getFbq();
  if (!fbq) return false;

  markDonationFired(eventId);
  fbq(
    'track',
    'Donate',
    {
      value: Number(params.valueRupees.toFixed(2)),
      currency: META_CURRENCY,
      content_type: 'product',
      content_ids: params.contentIds,
      content_name: params.contentName,
      num_items: 1,
    },
    { eventID: eventId }
  );
  return true;
}

function readCookie(name: string): string {
  if (typeof document === 'undefined' || !document.cookie) return '';
  const pairs = document.cookie.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx <= 0) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(pair.slice(idx + 1).trim());
      } catch {
        return pair.slice(idx + 1).trim();
      }
    }
  }
  return '';
}

export function getMetaBrowserContext(): {
  fbp?: string;
  fbc?: string;
  eventSourceUrl?: string;
} {
  if (typeof window === 'undefined') return {};
  const fbp = readCookie('_fbp');
  const fbc = readCookie('_fbc');
  const out: { fbp?: string; fbc?: string; eventSourceUrl?: string } = {};
  if (/^fb\.\d+\.\d+\.\d{1,30}$/.test(fbp)) {
    out.fbp = fbp;
  }
  if (/^fb\.\d+\.\d+\.[A-Za-z0-9._-]{1,160}$/.test(fbc)) {
    out.fbc = fbc;
  }
  // Strip query parameters & hashes so receipt tokens never leave the browser in CAPI event_source_url
  if (window.location?.origin && window.location.origin.startsWith('http')) {
    out.eventSourceUrl = `${window.location.origin}${window.location.pathname || '/'}`.slice(0, 500);
  }
  return out;
}
