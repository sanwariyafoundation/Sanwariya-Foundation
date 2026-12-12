import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { db } from '../db.ts';
import {
  getCentralFoundationInfo,
  getMissingFieldLabels,
  resolveDocumentPlaceholders,
} from '../docsCatalog.ts';
import { PRIVATE_CUSTOM_PDF_DIR } from '../paths.ts';
import { buildDocumentPdfBuffer, writePdfFileOnDisk } from '../pdfGenerator.ts';
import {
  getAllSettingsMap,
  getPublicSettings,
  getPublishedCampaignBySlug,
  queryCampaigns,
  queryPublicPoliciesList,
  safeParseJson,
  type OfficialDocumentRow,
} from '../queries.ts';
import { isValidEmail, isValidPhone, rateLimit } from '../security.ts';

export const publicRouter = express.Router();

publicRouter.get('/bootstrap', (_req, res) => {
  const settings = getPublicSettings();
  const heroSlides = db
    .prepare('SELECT * FROM hero_slides WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all();
  const causes = db
    .prepare('SELECT * FROM causes WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all();
  const categories = db.prepare('SELECT * FROM campaign_categories ORDER BY name ASC').all();
  const campaigns = queryCampaigns({ publishedOnly: true });
  const impactMetrics = db
    .prepare('SELECT * FROM impact_metrics WHERE is_visible = 1 ORDER BY sort_order ASC, id ASC')
    .all();
  const donationTiers = db
    .prepare('SELECT * FROM donation_tiers WHERE is_active = 1 ORDER BY sort_order ASC, amount_paise ASC')
    .all();
  const galleryItems = db
    .prepare('SELECT * FROM gallery_items WHERE is_published = 1 ORDER BY sort_order ASC, id DESC')
    .all();
  const impactStories = db
    .prepare('SELECT * FROM impact_stories WHERE is_published = 1 ORDER BY sort_order ASC, id DESC')
    .all();
  const testimonials = db
    .prepare('SELECT * FROM testimonials WHERE is_approved = 1 ORDER BY sort_order ASC, id DESC')
    .all();
  const faqs = db
    .prepare('SELECT * FROM faqs WHERE is_published = 1 ORDER BY sort_order ASC, id ASC')
    .all();

  const recentDonations = settings.show_recent_donors_public
    ? db
        .prepare(
          `
          SELECT
            d.id,
            CASE WHEN d.is_anonymous = 1 THEN 'Anonymous Donor' ELSE d.donor_display_name END AS display_name,
            d.amount_paise,
            d.currency,
            d.message,
            d.verified_at,
            c.title AS campaign_title,
            c.slug AS campaign_slug
          FROM donations d
          LEFT JOIN campaigns c ON c.id = d.campaign_id
          WHERE d.status = 'verified'
          ORDER BY d.verified_at DESC, d.id DESC
          LIMIT 8
        `
        )
        .all()
    : [];

  const razorpayConfigured = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

  res.json({
    settings,
    heroSlides,
    causes,
    categories,
    campaigns,
    impactMetrics,
    donationTiers,
    recentDonations,
    galleryItems,
    impactStories,
    testimonials,
    faqs,
    paymentConfig: {
      mode: razorpayConfigured ? 'razorpay' : 'upi_qr',
      razorpayKeyId: razorpayConfigured ? process.env.RAZORPAY_KEY_ID : null,
      currency: 'INR',
      recurringEnabled: false,
    },
  });
});

publicRouter.get('/campaigns', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;
  const featured = req.query.featured === 'true';
  const campaigns = queryCampaigns({
    publishedOnly: true,
    featuredOnly: featured,
    categorySlug: category,
    search,
  });
  res.json({ campaigns });
});

publicRouter.get('/campaigns/:slug', (req, res) => {
  const campaign = getPublishedCampaignBySlug(req.params.slug);
  if (!campaign) {
    res.status(404).json({ error: 'Campaign not found.' });
    return;
  }

  const settings = getPublicSettings();
  const recentSupporters = settings.show_recent_donors_public
    ? db
        .prepare(
          `
          SELECT
            d.id,
            CASE WHEN d.is_anonymous = 1 THEN 'Anonymous Donor' ELSE d.donor_display_name END AS display_name,
            d.amount_paise,
            d.message,
            d.verified_at
          FROM donations d
          WHERE d.campaign_id = ? AND d.status = 'verified'
          ORDER BY d.verified_at DESC, d.id DESC
          LIMIT 10
        `
        )
        .all(campaign.id)
    : [];

  res.json({ campaign, recentSupporters });
});

publicRouter.get('/transparency', (_req, res) => {
  const settings = getPublicSettings();
  const totals = db
    .prepare(
      `
      SELECT
        COUNT(*) AS verified_donations_count,
        COALESCE(SUM(amount_paise), 0) AS total_verified_paise,
        COUNT(DISTINCT donor_id) AS unique_donors_count
      FROM donations
      WHERE status = 'verified'
    `
    )
    .get() as {
      verified_donations_count: number;
      total_verified_paise: number;
      unique_donors_count: number;
    };

  const campaigns = queryCampaigns({ publishedOnly: true }).map((c) => ({
    id: c.id,
    slug: c.slug,
    title: c.title,
    goal_amount_paise: c.goal_amount_paise,
    raised_amount_paise: c.raised_amount_paise,
    progress_percent: c.progress_percent,
    verified_donor_count: c.verified_donor_count,
  }));

  res.json({
    totals,
    campaigns,
    legalRegistrationSummary: settings.legal_registration_summary,
    taxExemptionVerified: settings.tax_exemption_verified,
    taxExemptionNote: settings.tax_exemption_note,
  });
});

publicRouter.post('/contact', rateLimit('public_contact', 10, 15 * 60 * 1000), (req, res) => {
  const honeypot = String(req.body?.website || '').trim();
  if (honeypot) {
    res.status(200).json({ ok: true, message: 'Your message has been received by Sanwariya Foundation.' });
    return;
  }

  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim();
  const phone = String(req.body?.phone || '').trim();
  const subject = String(req.body?.subject || '').trim();
  const reason = String(req.body?.reason || '').trim().slice(0, 120);
  const message = String(req.body?.message || '').trim();
  const consentProvided = req.body?.consentAccepted;

  if (consentProvided === false) {
    res.status(400).json({ error: 'Please accept the privacy consent to send your message.' });
    return;
  }
  if (name.length < 2 || name.length > 120) {
    res.status(400).json({ error: 'Please provide your full name.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (phone && !isValidPhone(phone)) {
    res.status(400).json({ error: 'Please provide a valid phone number.' });
    return;
  }
  if (subject.length < 3 || subject.length > 200) {
    res.status(400).json({ error: 'Please enter a subject (3–200 characters).' });
    return;
  }
  if (message.length < 10 || message.length > 3000) {
    res.status(400).json({ error: 'Please enter your message (at least 10 characters).' });
    return;
  }

  const info = db
    .prepare(
      `
      INSERT INTO contact_messages (name, email, phone, subject, reason, message, consent_accepted)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(name, email.toLowerCase(), phone, subject, reason, message, consentProvided === false ? 0 : 1);

  res.status(201).json({
    ok: true,
    id: info.lastInsertRowid,
    message: 'Your message has been received by Sanwariya Foundation.',
  });
});

publicRouter.post('/volunteers', rateLimit('public_volunteer', 10, 15 * 60 * 1000), (req, res) => {
  const honeypot = String(req.body?.website || '').trim();
  if (honeypot) {
    res.status(200).json({ ok: true, message: 'Thank you for volunteering with Sanwariya Foundation.' });
    return;
  }

  const fullName = String(req.body?.fullName || '').trim();
  const email = String(req.body?.email || '').trim();
  const phone = String(req.body?.phone || '').trim();
  const city = String(req.body?.city || '').trim();
  const state = String(req.body?.state || '').trim().slice(0, 100);
  const age = String(req.body?.age || '').trim().slice(0, 10);
  const interestArea = String(req.body?.interestArea || '').trim();
  const skills = String(req.body?.skills || '').trim().slice(0, 250);
  const availability = String(req.body?.availability || '').trim();
  const message = String(req.body?.message || '').trim();
  const consentProvided = req.body?.consentAccepted;

  if (consentProvided === false) {
    res.status(400).json({ error: 'Please confirm your volunteer declaration and privacy consent.' });
    return;
  }
  if (fullName.length < 2 || fullName.length > 120) {
    res.status(400).json({ error: 'Please enter your full name.' });
    return;
  }
  if (email && !isValidEmail(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (!isValidPhone(phone)) {
    res.status(400).json({ error: 'Please provide a valid mobile or phone number.' });
    return;
  }
  if (age && (!/^\d{1,3}$/.test(age) || Number(age) < 14 || Number(age) > 100)) {
    res.status(400).json({ error: 'Please provide a valid age (14–100).' });
    return;
  }

  const info = db
    .prepare(
      `
      INSERT INTO volunteers (full_name, email, phone, city, state, age, interest_area, skills, availability, message, consent_accepted)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      fullName,
      email ? email.toLowerCase() : '',
      phone,
      city,
      state,
      age,
      interestArea,
      skills,
      availability,
      message,
      consentProvided === false ? 0 : 1
    );

  res.status(201).json({
    ok: true,
    id: info.lastInsertRowid,
    message: 'Thank you for volunteering with Sanwariya Foundation. Our team will review your application.',
  });
});

publicRouter.post('/newsletter', rateLimit('public_newsletter', 15, 15 * 60 * 1000), (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const honeypot = String(req.body?.website || '').trim();
  if (honeypot) {
    res.status(200).json({ ok: true, message: 'Subscription recorded.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }

  const existing = db.prepare('SELECT id, status, unsubscribe_token FROM newsletter_subscribers WHERE email = ?').get(email) as
    | { id: number; status: string; unsubscribe_token: string }
    | undefined;

  if (existing) {
    if (existing.status === 'unsubscribed') {
      db.prepare("UPDATE newsletter_subscribers SET status = 'subscribed' WHERE id = ?").run(existing.id);
    }
    res.json({
      ok: true,
      unsubscribeToken: existing.unsubscribe_token,
      message: 'You are subscribed to Sanwariya Foundation updates.',
    });
    return;
  }

  const token = crypto.randomBytes(24).toString('hex');
  db.prepare(
    `
    INSERT INTO newsletter_subscribers (email, status, unsubscribe_token)
    VALUES (?, 'subscribed', ?)
  `
  ).run(email, token);

  res.status(201).json({
    ok: true,
    unsubscribeToken: token,
    message: 'Thank you for subscribing to Sanwariya Foundation updates.',
  });
});

publicRouter.post('/newsletter/unsubscribe', (req, res) => {
  const token = String(req.body?.token || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();

  if (!token && !isValidEmail(email)) {
    res.status(400).json({ error: 'Valid unsubscribe token or email is required.' });
    return;
  }

  const result = token
    ? db.prepare("UPDATE newsletter_subscribers SET status = 'unsubscribed' WHERE unsubscribe_token = ?").run(token)
    : db.prepare("UPDATE newsletter_subscribers SET status = 'unsubscribed' WHERE email = ?").run(email);

  if (result.changes === 0) {
    res.status(404).json({ error: 'Subscription record not found.' });
    return;
  }

  res.json({ ok: true, message: 'You have been unsubscribed from future updates.' });
});

// Public Official Policies Directory & Downloadable Public Forms
publicRouter.get('/policies', (_req, res) => {
  res.json({ policies: queryPublicPoliciesList() });
});

publicRouter.get('/policies/:slug', (req, res) => {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const row = db
    .prepare(
      `
      SELECT * FROM official_documents
      WHERE slug = ?
        AND (category = 'public_policy' OR public_download_allowed = 1)
        AND status != 'archived'
    `
    )
    .get(slug) as OfficialDocumentRow | undefined;

  if (!row) {
    res.status(404).json({ error: 'Policy document not found.' });
    return;
  }

  const settingsMap = getAllSettingsMap();
  const info = getCentralFoundationInfo(settingsMap);
  const reqKeys = safeParseJson<string[]>(row.required_setting_keys_json, []);
  const missingFields = getMissingFieldLabels(info, reqKeys);
  const resolvedMarkdown = resolveDocumentPlaceholders(row.content_markdown, info, {
    includeInternalPan: false,
  });

  res.json({
    policy: {
      id: row.id,
      doc_code: row.doc_code,
      slug: row.slug,
      title: row.title,
      short_description: row.short_description,
      category: row.category,
      version: row.version,
      status: row.status,
      is_published: row.status === 'published',
      requires_legal_review: row.requires_legal_review === 1,
      public_download_allowed: row.public_download_allowed === 1,
      has_custom_pdf: Boolean(row.custom_pdf_path),
      missing_fields: missingFields,
      resolved_markdown: resolvedMarkdown,
      updated_at: row.updated_at,
      published_at: row.published_at,
    },
  });
});

publicRouter.get('/policies/:slug/pdf', async (req, res) => {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const row = db
    .prepare(
      `
      SELECT * FROM official_documents
      WHERE slug = ?
        AND (category = 'public_policy' OR public_download_allowed = 1)
        AND status != 'archived'
    `
    )
    .get(slug) as OfficialDocumentRow | undefined;

  if (!row) {
    res.status(404).json({ error: 'Public PDF document not found.' });
    return;
  }

  if (row.custom_pdf_path) {
    const customTarget = path.resolve(PRIVATE_CUSTOM_PDF_DIR, path.basename(row.custom_pdf_path));
    if (customTarget.startsWith(PRIVATE_CUSTOM_PDF_DIR + path.sep) && fs.existsSync(customTarget)) {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="sanwariya-${row.slug}-${row.doc_code}.pdf"`);
      res.sendFile(customTarget);
      return;
    }
  }

  const settingsMap = getAllSettingsMap();
  const info = getCentralFoundationInfo(settingsMap);
  const resolvedMarkdown = resolveDocumentPlaceholders(row.content_markdown, info, {
    includeInternalPan: false,
  });

  const pdfBuffer = await buildDocumentPdfBuffer(
    {
      docCode: row.doc_code,
      title: row.title,
      version: row.version,
      status: row.status,
      updatedAt: row.updated_at,
      markdownContent: resolvedMarkdown,
    },
    info
  );
  writePdfFileOnDisk(row.doc_code, pdfBuffer);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="sanwariya-${row.slug}-${row.doc_code}.pdf"`);
  res.send(pdfBuffer);
});
