import fs from 'fs';
import path from 'path';
import { db, initializeDatabase } from '../server/db.ts';
import {
  getPublicSettings,
  queryCampaigns,
  queryPublicPoliciesList,
} from '../server/queries.ts';

async function main(): Promise<void> {
  await initializeDatabase();

  // Ensure SQLite file on disk is up to date
  try {
    db.pragma('wal_checkpoint(TRUNCATE)');
  } catch {
    // Ignore if unsupported
  }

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

const bootstrapPayload = {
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
    mode: 'upi_qr' as const,
    razorpayKeyId: null,
    currency: 'INR',
    recurringEnabled: false,
  },
};

const transparencyTotals = db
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
  .get();

const transparencyPayload = {
  totals: transparencyTotals,
  campaigns: campaigns.map((c) => ({
    id: c.id,
    slug: c.slug,
    title: c.title,
    goal_amount_paise: c.goal_amount_paise,
    raised_amount_paise: c.raised_amount_paise,
    progress_percent: c.progress_percent,
    verified_donor_count: c.verified_donor_count,
  })),
  legalRegistrationSummary: settings.legal_registration_summary,
  taxExemptionVerified: settings.tax_exemption_verified,
  taxExemptionNote: settings.tax_exemption_note,
};

const policiesPayload = {
  policies: queryPublicPoliciesList(),
};

const publicDataDir = path.resolve(process.cwd(), 'public', 'data');
fs.mkdirSync(publicDataDir, { recursive: true });
fs.writeFileSync(path.join(publicDataDir, 'bootstrap.json'), JSON.stringify(bootstrapPayload));
fs.writeFileSync(path.join(publicDataDir, 'transparency.json'), JSON.stringify(transparencyPayload));
fs.writeFileSync(path.join(publicDataDir, 'policies.json'), JSON.stringify(policiesPayload));

const srcDataDir = path.resolve(process.cwd(), 'src', 'data');
fs.mkdirSync(srcDataDir, { recursive: true });
fs.writeFileSync(
  path.join(srcDataDir, 'initialBootstrap.ts'),
  `import type { BootstrapData } from '../types';\n\nexport const INITIAL_BOOTSTRAP_DATA: BootstrapData = ${JSON.stringify(
    bootstrapPayload
  )};\n`
);

  console.log(
    `Generated static snapshots: ${campaigns.length} campaigns, ${heroSlides.length} hero slides, ${policiesPayload.policies.length} policies.`
  );
}

main().catch((err) => {
  console.error('Failed to generate static snapshots:', err);
  process.exit(1);
});
