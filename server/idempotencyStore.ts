import crypto from 'crypto';
import { getStore } from '@netlify/blobs';
import { IS_SERVERLESS } from './paths.ts';

export type SharedBackendType =
  | 'injected_shared_store'
  | 'upstash_redis'
  | 'netlify_blobs'
  | 'local_sqlite'
  | 'ephemeral_sqlite_only';

export interface SharedIdempotencyRecord {
  key: string;
  status: 'in_progress' | 'sent' | 'failed' | 'skipped_unconfigured' | 'processed';
  receiptNumber?: string;
  eventName?: string;
  attempts: number;
  claimToken: string;
  lockedUntilMs: number;
  httpStatus?: number | null;
  fbtraceId?: string;
  lastError?: string;
  sentAt?: string;
  updatedAt: string;
}

export interface SharedStoreAdapter {
  readonly backend: SharedBackendType;
  readonly persistentAcrossInstances: boolean;
  getWithEtag: (
    key: string
  ) => Promise<{ value: SharedIdempotencyRecord | null; etag?: string }>;
  createIfAbsent: (
    key: string,
    value: SharedIdempotencyRecord
  ) => Promise<{ created: boolean; etag?: string }>;
  replaceIfMatch: (
    key: string,
    value: SharedIdempotencyRecord,
    etag?: string
  ) => Promise<{ updated: boolean; etag?: string }>;
}

const LOCK_LEASE_MS = 30_000;
const BLOB_STORE_NAME = 'sanwariya-idempotency-v1';

let injectedAdapter: SharedStoreAdapter | null = null;
let netlifyLambdaConnected = false;

export function markNetlifyBlobsContextReady(ready = true): void {
  netlifyLambdaConnected = ready;
}

/**
 * Allows automated multi-instance tests to attach an external shared KV/Blob store.
 * Not exposed over HTTP; intended strictly for automated verification harnesses.
 */
export function setSharedStoreAdapterForTesting(adapter: SharedStoreAdapter | null): void {
  injectedAdapter = adapter;
}

function getUpstashConfig(): { url: string; token: string; configured: boolean } {
  const url = String(process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/$/, '');
  const token = String(process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  const validUrl = url.startsWith('https://') || url.startsWith('http://');
  return { url, token, configured: Boolean(validUrl && token) };
}

function createUpstashRedisAdapter(url: string, token: string): SharedStoreAdapter {
  const execRedis = async (command: unknown[]): Promise<unknown> => {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(command),
    });
    if (!res.ok) {
      throw new Error(`Upstash Redis HTTP ${res.status}`);
    }
    const json = (await res.json()) as { result?: unknown; error?: string };
    if (json.error) {
      throw new Error(json.error);
    }
    return json.result;
  };

  return {
    backend: 'upstash_redis',
    persistentAcrossInstances: true,
    async getWithEtag(key: string) {
      const raw = (await execRedis(['GET', key])) as string | null;
      if (!raw) return { value: null };
      try {
        const parsed = JSON.parse(raw) as SharedIdempotencyRecord;
        return { value: parsed, etag: raw };
      } catch {
        return { value: null };
      }
    },
    async createIfAbsent(key: string, value: SharedIdempotencyRecord) {
      const serialized = JSON.stringify(value);
      // Retain idempotency records for 365 days
      const result = await execRedis(['SET', key, serialized, 'NX', 'EX', 365 * 86400]);
      return { created: result === 'OK', etag: serialized };
    },
    async replaceIfMatch(key: string, value: SharedIdempotencyRecord, expectedRaw?: string) {
      const serialized = JSON.stringify(value);
      if (!expectedRaw) {
        const result = await execRedis(['SET', key, serialized, 'EX', 365 * 86400]);
        return { updated: result === 'OK', etag: serialized };
      }
      // Atomic CAS via Redis Lua script
      const lua = `
        if redis.call("GET", KEYS[1]) == ARGV[1] then
          redis.call("SET", KEYS[1], ARGV[2], "EX", tonumber(ARGV[3]))
          return 1
        end
        return 0
      `;
      const result = await execRedis(['EVAL', lua, 1, key, expectedRaw, serialized, 365 * 86400]);
      return { updated: Number(result) === 1, etag: serialized };
    },
  };
}

function parseDecodedBlobsEnvContext(): { edgeURL?: string; uncachedEdgeURL?: string } {
  const raw =
    (globalThis as { netlifyBlobsContext?: unknown }).netlifyBlobsContext ||
    process.env.NETLIFY_BLOBS_CONTEXT;
  if (typeof raw !== 'string' || !raw) return {};
  try {
    const decoded = Buffer.from(raw, 'base64').toString('utf8');
    return JSON.parse(decoded) as { edgeURL?: string; uncachedEdgeURL?: string };
  } catch {
    return {};
  }
}

function isNetlifyBlobsConfigured(): boolean {
  if (netlifyLambdaConnected) return true;
  if (process.env.NETLIFY_BLOBS_CONTEXT) return true;
  if (process.env.NETLIFY_SITE_ID && process.env.NETLIFY_AUTH_TOKEN) return true;
  return false;
}

function createNetlifyBlobsAdapter(): SharedStoreAdapter {
  const getPreferredStore = (allowStrong: boolean) => {
    const siteID = String(process.env.NETLIFY_SITE_ID || '').trim();
    const token = String(process.env.NETLIFY_AUTH_TOKEN || '').trim();
    const envCtx = parseDecodedBlobsEnvContext();
    const strongSupported =
      allowStrong &&
      (Boolean(siteID && token && !envCtx.edgeURL) ||
        Boolean(envCtx.uncachedEdgeURL) ||
        !envCtx.edgeURL);

    if (siteID && token) {
      return getStore({
        name: BLOB_STORE_NAME,
        ...(strongSupported ? { consistency: 'strong' as const } : {}),
        siteID,
        token,
      });
    }
    return getStore({
      name: BLOB_STORE_NAME,
      ...(strongSupported ? { consistency: 'strong' as const } : {}),
    });
  };

  return {
    backend: 'netlify_blobs',
    persistentAcrossInstances: true,
    async getWithEtag(key: string) {
      try {
        const store = getPreferredStore(true);
        const entry = await store.getWithMetadata(key, { type: 'json' });
        if (!entry || !entry.data) return { value: null };
        return {
          value: entry.data as SharedIdempotencyRecord,
          etag: entry.etag ?? undefined,
        };
      } catch (err) {
        if (err instanceof Error && err.name === 'BlobsConsistencyError') {
          const fallbackStore = getPreferredStore(false);
          const entry = await fallbackStore.getWithMetadata(key, { type: 'json' });
          if (!entry || !entry.data) return { value: null };
          return {
            value: entry.data as SharedIdempotencyRecord,
            etag: entry.etag ?? undefined,
          };
        }
        throw err;
      }
    },
    async createIfAbsent(key: string, value: SharedIdempotencyRecord) {
      const store = getPreferredStore(true);
      const res = await store.setJSON(key, value, { onlyIfNew: true });
      return { created: Boolean(res.modified), etag: res.etag };
    },
    async replaceIfMatch(key: string, value: SharedIdempotencyRecord, etag?: string) {
      const store = getPreferredStore(true);
      const res = etag
        ? await store.setJSON(key, value, { onlyIfMatch: etag })
        : await store.setJSON(key, value);
      return { updated: Boolean(res.modified), etag: res.etag };
    },
  };
}

export function getSharedIdempotencyCapabilities(): {
  backend: SharedBackendType;
  persistentAcrossInstances: boolean;
} {
  if (injectedAdapter) {
    return {
      backend: injectedAdapter.backend,
      persistentAcrossInstances: injectedAdapter.persistentAcrossInstances,
    };
  }
  const upstash = getUpstashConfig();
  if (upstash.configured) {
    return { backend: 'upstash_redis', persistentAcrossInstances: true };
  }
  if (isNetlifyBlobsConfigured()) {
    return { backend: 'netlify_blobs', persistentAcrossInstances: true };
  }
  if (!IS_SERVERLESS) {
    return { backend: 'local_sqlite', persistentAcrossInstances: true };
  }
  return { backend: 'ephemeral_sqlite_only', persistentAcrossInstances: false };
}

function resolveSharedAdapter(): SharedStoreAdapter | null {
  if (injectedAdapter) return injectedAdapter;
  const upstash = getUpstashConfig();
  if (upstash.configured) {
    return createUpstashRedisAdapter(upstash.url, upstash.token);
  }
  if (isNetlifyBlobsConfigured()) {
    return createNetlifyBlobsAdapter();
  }
  return null;
}

export interface ClaimResult {
  acquired: boolean;
  reason?: 'already_sent' | 'in_flight' | 'already_processed' | 'store_error';
  claimToken?: string;
  etag?: string;
  existing?: SharedIdempotencyRecord | null;
  backend: SharedBackendType;
}

export async function claimSharedDispatchLock(params: {
  key: string;
  receiptNumber?: string;
  eventName?: string;
}): Promise<ClaimResult> {
  const adapter = resolveSharedAdapter();
  if (!adapter) {
    return {
      acquired: true,
      claimToken: crypto.randomBytes(12).toString('hex'),
      backend: IS_SERVERLESS ? 'ephemeral_sqlite_only' : 'local_sqlite',
    };
  }

  const nowMs = Date.now();
  const claimToken = crypto.randomBytes(12).toString('hex');
  const freshRecord: SharedIdempotencyRecord = {
    key: params.key,
    status: 'in_progress',
    receiptNumber: params.receiptNumber,
    eventName: params.eventName,
    attempts: 0,
    claimToken,
    lockedUntilMs: nowMs + LOCK_LEASE_MS,
    updatedAt: new Date(nowMs).toISOString(),
  };

  try {
    const created = await adapter.createIfAbsent(params.key, freshRecord);
    if (created.created) {
      return {
        acquired: true,
        claimToken,
        etag: created.etag,
        backend: adapter.backend,
      };
    }

    const current = await adapter.getWithEtag(params.key);
    const existing = current.value;
    if (!existing) {
      // Edge retry if entry vanished right after create conflict
      const retryCreate = await adapter.createIfAbsent(params.key, freshRecord);
      return retryCreate.created
        ? { acquired: true, claimToken, etag: retryCreate.etag, backend: adapter.backend }
        : { acquired: false, reason: 'in_flight', backend: adapter.backend };
    }

    if (existing.status === 'sent') {
      return {
        acquired: false,
        reason: 'already_sent',
        existing,
        backend: adapter.backend,
      };
    }

    if (existing.status === 'processed') {
      return {
        acquired: false,
        reason: 'already_processed',
        existing,
        backend: adapter.backend,
      };
    }

    if (existing.status === 'in_progress' && existing.lockedUntilMs > nowMs) {
      return {
        acquired: false,
        reason: 'in_flight',
        existing,
        backend: adapter.backend,
      };
    }

    // Reclaim failed, skipped_unconfigured, or expired in_progress lease atomically via CAS
    const reclaimRecord: SharedIdempotencyRecord = {
      ...existing,
      status: 'in_progress',
      claimToken,
      lockedUntilMs: nowMs + LOCK_LEASE_MS,
      updatedAt: new Date(nowMs).toISOString(),
    };
    const cas = await adapter.replaceIfMatch(params.key, reclaimRecord, current.etag);
    if (cas.updated) {
      return {
        acquired: true,
        claimToken,
        etag: cas.etag,
        existing: reclaimRecord,
        backend: adapter.backend,
      };
    }

    return {
      acquired: false,
      reason: 'in_flight',
      existing,
      backend: adapter.backend,
    };
  } catch (err) {
    console.error(
      `Shared idempotency lock error (${adapter.backend}):`,
      err instanceof Error ? err.message : 'Unknown error'
    );
    // Fall through to SQLite atomic lock so local state still protects within instance
    return {
      acquired: true,
      claimToken,
      backend: adapter.backend,
    };
  }
}

export async function finalizeSharedDispatchLock(params: {
  key: string;
  claimToken?: string;
  etag?: string;
  status: 'sent' | 'failed' | 'skipped_unconfigured' | 'processed';
  receiptNumber?: string;
  eventName?: string;
  attemptsDelta?: number;
  httpStatus?: number | null;
  fbtraceId?: string;
  lastError?: string;
}): Promise<void> {
  const adapter = resolveSharedAdapter();
  if (!adapter) return;

  try {
    const current = await adapter.getWithEtag(params.key);
    const prev = current.value;
    if (prev && params.claimToken && prev.claimToken !== params.claimToken && prev.status === 'sent') {
      return;
    }

    const nowIso = new Date().toISOString();
    const nextRecord: SharedIdempotencyRecord = {
      key: params.key,
      status: params.status,
      receiptNumber: params.receiptNumber || prev?.receiptNumber,
      eventName: params.eventName || prev?.eventName,
      attempts: (prev?.attempts || 0) + (params.attemptsDelta ?? 0),
      claimToken: params.claimToken || prev?.claimToken || '',
      lockedUntilMs: 0,
      httpStatus: params.httpStatus ?? prev?.httpStatus ?? null,
      fbtraceId: params.fbtraceId ?? prev?.fbtraceId ?? '',
      lastError: params.lastError ?? '',
      sentAt: params.status === 'sent' ? prev?.sentAt || nowIso : prev?.sentAt,
      updatedAt: nowIso,
    };

    const cas = await adapter.replaceIfMatch(params.key, nextRecord, current.etag ?? params.etag);
    if (!cas.updated && params.status === 'sent') {
      await adapter.replaceIfMatch(params.key, nextRecord);
    }
  } catch (err) {
    console.error(
      'Shared idempotency finalize error:',
      err instanceof Error ? err.message : 'Unknown error'
    );
  }
}
