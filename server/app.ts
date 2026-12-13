import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import { db, initializeDatabase } from './db.ts';
import { UPLOADS_DIR } from './paths.ts';
import { getPublicSettings, queryCampaigns } from './queries.ts';
import { adminRouter } from './routes/admin.ts';
import { analyticsRouter } from './routes/analytics.ts';
import { donationsRouter, handleRazorpayWebhook } from './routes/donations.ts';
import { publicRouter } from './routes/public.ts';

let dbReadyPromise: Promise<void> | null = null;

export async function ensureInitialized(): Promise<void> {
  if (!dbReadyPromise) {
    dbReadyPromise = initializeDatabase();
  }
  return dbReadyPromise;
}

export async function createApiApp(): Promise<express.Express> {
  await ensureInitialized();

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  // Preserve raw body for payment gateway webhook HMAC verification
  app.post(
    '/api/webhooks/razorpay',
    express.raw({ type: 'application/json', limit: '1mb' }),
    (req, res) => {
      (req as express.Request & { rawBody?: Buffer }).rawBody = Buffer.isBuffer(req.body)
        ? req.body
        : Buffer.from(JSON.stringify(req.body || {}));
      void handleRazorpayWebhook(req, res).catch((err) => {
        console.error('Unhandled Razorpay webhook error:', err);
        if (!res.headersSent) {
          res.status(500).json({ error: 'Webhook processing failed.' });
        }
      });
    }
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: false }));

  // Serve uploaded media safely
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=86400');
      },
    })
  );

  // Health check
  app.get('/api/health', (_req, res) => {
    const row = db.prepare('SELECT 1 as ok').get() as { ok: number };
    res.json({ status: 'ok', db: row.ok === 1 });
  });

  // Core API Routers
  app.use('/api/public', publicRouter);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/donations', donationsRouter);
  app.use('/api/admin', adminRouter);

  // Dynamic SEO Sitemap & Robots.txt
  app.get('/robots.txt', (req, res) => {
    const settings = getPublicSettings();
    const baseUrl =
      settings.website_domain ||
      process.env.URL ||
      process.env.APP_URL ||
      `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        `Sitemap: ${baseUrl.replace(/\/$/, '')}/sitemap.xml`,
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const settings = getPublicSettings();
    const baseUrl = (
      settings.website_domain ||
      process.env.URL ||
      process.env.APP_URL ||
      `${req.protocol}://${req.get('host')}`
    ).replace(/\/$/, '');
    const staticPaths = [
      '/',
      '/about',
      '/mission-vision',
      '/our-work',
      '/campaigns',
      '/donate',
      '/contact',
      '/faq',
      '/financial-transparency',
      '/policies',
      '/privacy-policy',
      '/terms-and-conditions',
      '/refund-policy',
      '/donation-policy',
      '/transparency-policy',
      '/disclaimer',
      '/cookie-policy',
      '/grievance-policy',
      '/volunteer-policy',
      '/child-safeguarding',
      '/photo-consent',
      '/receipt-policy',
      '/data-retention',
      '/accessibility',
    ];
    const campaigns = queryCampaigns({ publishedOnly: true });
    const urls = [
      ...staticPaths.map((p) => `${baseUrl}${p}`),
      ...campaigns.map((c) => `${baseUrl}/campaigns/${c.slug}`),
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</loc></url>`).join('\n')}
</urlset>`;

    res.type('application/xml').send(xml);
  });

  return app;
}
