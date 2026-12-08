import express from 'express';
import serverless from 'serverless-http';
import { createApiApp } from '../../server/app.ts';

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
    })();
  }
  return cachedHandlerPromise;
}

export const handler = async (
  event: Parameters<ServerlessHandler>[0],
  context: Parameters<ServerlessHandler>[1]
) => {
  const fn = await getHandler();
  return fn(event, context);
};
