import { connectLambda } from '@netlify/blobs';
import express from 'express';
import serverless from 'serverless-http';
import { createApiApp } from '../../server/app.ts';
import { markNetlifyBlobsContextReady } from '../../server/idempotencyStore.ts';

type ServerlessHandler = ReturnType<typeof serverless>;
let cachedHandlerPromise: Promise<ServerlessHandler> | null = null;

async function getHandler(): Promise<ServerlessHandler> {
  if (!cachedHandlerPromise) {
    cachedHandlerPromise = (async () => {
      const wrapper = express();
      const apiApp = await createApiApp();

      // Normalize Netlify Function invocation paths (both direct /.netlify/functions/api/... and rewritten /api/...)
      wrapper.use((req, _res, next) => {
        const fnPrefix = '/.netlify/functions/api';
        if (req.url.startsWith(fnPrefix)) {
          let rest = req.url.slice(fnPrefix.length) || '/';
          if (!rest.startsWith('/')) {
            rest = `/${rest}`;
          }
          const [pathname, query] = rest.split('?');
          const isRootSeo = pathname === '/robots.txt' || pathname === '/sitemap.xml';
          const normalizedPath =
            isRootSeo || pathname.startsWith('/api/') || pathname === '/api'
              ? pathname
              : pathname === '/'
              ? '/api/health'
              : `/api${pathname}`;
          req.url = query ? `${normalizedPath}?${query}` : normalizedPath;
        }
        next();
      });

      wrapper.use(apiApp);

      return serverless(wrapper, {
        binary: ['application/pdf', 'image/*', 'application/octet-stream'],
      });
    })().catch((err) => {
      cachedHandlerPromise = null;
      throw err;
    });
  }
  return cachedHandlerPromise;
}

export const handler = async (
  event: Parameters<ServerlessHandler>[0],
  context: Parameters<ServerlessHandler>[1]
) => {
  try {
    const maybeBlobsEvent = event as unknown as { blobs?: unknown };
    if (maybeBlobsEvent && typeof maybeBlobsEvent.blobs === 'string' && maybeBlobsEvent.blobs.length > 0) {
      try {
        connectLambda(event as unknown as Parameters<typeof connectLambda>[0]);
        markNetlifyBlobsContextReady(true);
      } catch {
        markNetlifyBlobsContextReady(false);
      }
    } else {
      markNetlifyBlobsContextReady(Boolean(process.env.NETLIFY_BLOBS_CONTEXT));
    }
    const fn = await getHandler();
    return await fn(event, context);
  } catch (err) {
    console.error('Netlify API handler error:', err);
    return {
      statusCode: 500,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      },
      body: JSON.stringify({
        error: 'The donation service encountered a temporary server error. Please try again.',
      }),
    };
  }
};
