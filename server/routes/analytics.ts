import express from 'express';
import {
  bootstrapOrResumeAnalyticsSession,
  ingestAnalyticsEvents,
  isValidSessionId,
  isValidVisitorId,
  type IncomingAnalyticsEvent,
} from '../analyticsService.ts';
import { rateLimit } from '../security.ts';

export const analyticsRouter = express.Router();

analyticsRouter.post(
  '/session',
  rateLimit('analytics_session', 90, 15 * 60 * 1000),
  (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const result = bootstrapOrResumeAnalyticsSession(
        {
          visitorId: body.visitorId,
          sessionId: body.sessionId,
          sessionToken: body.sessionToken,
          landingPath: body.landingPath,
          referrer: body.referrer,
          utmSource: body.utmSource,
          utmMedium: body.utmMedium,
          utmCampaign: body.utmCampaign,
          utmContent: body.utmContent,
          utmTerm: body.utmTerm,
          fbclid: body.fbclid,
          fbp: body.fbp,
          fbc: body.fbc,
          consentState: body.consentState,
        },
        req
      );
      res.status(200).json(result);
    } catch (err) {
      console.error('Analytics session bootstrap error:', err);
      res.status(500).json({ error: 'Unable to initialize analytics session.' });
    }
  }
);

analyticsRouter.post(
  '/events',
  express.text({ type: 'text/plain', limit: '128kb' }),
  rateLimit('analytics_events', 300, 15 * 60 * 1000),
  (req, res) => {
    try {
      let body: Record<string, unknown> = {};
      if (typeof req.body === 'string') {
        try {
          const parsed = JSON.parse(req.body);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            body = parsed as Record<string, unknown>;
          }
        } catch {
          res.status(400).json({ error: 'Malformed analytics beacon payload.' });
          return;
        }
      } else if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
        body = req.body as Record<string, unknown>;
      }

      const visitorId = typeof body.visitorId === 'string' ? body.visitorId.trim() : '';
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
      const sessionToken = typeof body.sessionToken === 'string' ? body.sessionToken.trim() : '';

      if (!isValidVisitorId(visitorId) || !isValidSessionId(sessionId) || !sessionToken) {
        res.status(403).json({ error: 'Signed analytics session credentials are required.' });
        return;
      }

      const events = Array.isArray(body.events) ? (body.events as IncomingAnalyticsEvent[]) : [];
      if (events.length === 0) {
        res.status(200).json({ ok: true, accepted: 0, deduped: 0 });
        return;
      }

      const result = ingestAnalyticsEvents({
        visitorId,
        sessionId,
        sessionToken,
        consentState: body.consentState,
        events,
      });

      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error || 'Rejected analytics batch.' });
        return;
      }

      res.status(200).json({
        ok: true,
        accepted: result.accepted,
        deduped: result.deduped,
      });
    } catch (err) {
      console.error('Analytics events ingestion error:', err);
      res.status(500).json({ error: 'Unable to record analytics events.' });
    }
  }
);
