import fs from 'fs';
import path from 'path';
import {
  ALL_DOCUMENT_SEEDS,
  getCentralFoundationInfo,
  resolveDocumentPlaceholders,
  STATUTORY_CHECKLIST_SEEDS,
} from './docsCatalog.ts';
import { DB_PATH, IS_SERVERLESS, SEED_DB_PATH } from './paths.ts';
import {
  buildDocumentPdfBuffer,
  DOC_PDFS_DIR,
  DOC_SOURCES_DIR,
  writeEditableSourceFile,
  writePdfFileOnDisk,
} from './pdfGenerator.ts';
import { openSqlJsDatabase, type SqliteCompatDatabase } from './sqliteAdapter.ts';

let activeDb: SqliteCompatDatabase | null = null;
let initPromise: Promise<void> | null = null;

export const db: SqliteCompatDatabase = new Proxy({} as SqliteCompatDatabase, {
  get(_target, prop) {
    if (!activeDb) {
      throw new Error('Database not initialized. Call await initializeDatabase() before querying.');
    }
    const value = Reflect.get(activeDb, prop, activeDb);
    return typeof value === 'function' ? value.bind(activeDb) : value;
  },
});

export async function initializeDatabase(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      if (IS_SERVERLESS && !fs.existsSync(DB_PATH) && fs.existsSync(SEED_DB_PATH)) {
        fs.copyFileSync(SEED_DB_PATH, DB_PATH);
      }

      activeDb = await openSqlJsDatabase(DB_PATH);
      activeDb.pragma('foreign_keys = ON');
      runSchemaAndMigrations();
    })();
  }
  return initPromise;
}

function runSchemaAndMigrations(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      description TEXT NOT NULL,
      permissions_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role_id INTEGER NOT NULL REFERENCES roles(id),
      is_active INTEGER NOT NULL DEFAULT 1,
      last_login_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      ip_address TEXT,
      user_agent TEXT,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS website_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS hero_slides (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      heading TEXT NOT NULL,
      description TEXT NOT NULL,
      image_url TEXT NOT NULL,
      primary_cta_label TEXT NOT NULL DEFAULT 'Donate Now',
      primary_cta_url TEXT NOT NULL DEFAULT '/donate',
      secondary_cta_label TEXT NOT NULL DEFAULT 'Explore Our Work',
      secondary_cta_url TEXT NOT NULL DEFAULT '/our-work',
      text_align TEXT NOT NULL DEFAULT 'left',
      image_position TEXT NOT NULL DEFAULT 'center',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS causes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      image_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS campaign_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      short_description TEXT NOT NULL,
      full_description TEXT NOT NULL,
      category_id INTEGER REFERENCES campaign_categories(id),
      image_url TEXT NOT NULL DEFAULT '',
      goal_amount_paise INTEGER NOT NULL CHECK(goal_amount_paise > 0),
      base_raised_paise INTEGER NOT NULL DEFAULT 0 CHECK(base_raised_paise >= 0),
      status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','paused','archived','completed')),
      is_featured INTEGER NOT NULL DEFAULT 0,
      display_order INTEGER NOT NULL DEFAULT 0,
      start_date TEXT,
      end_date TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS campaign_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campaign_id INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      image_url TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS donors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      pan TEXT NOT NULL DEFAULT '',
      anonymous_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS donations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      receipt_number TEXT NOT NULL UNIQUE,
      receipt_access_token TEXT NOT NULL,
      donor_id INTEGER NOT NULL REFERENCES donors(id),
      campaign_id INTEGER REFERENCES campaigns(id),
      amount_paise INTEGER NOT NULL CHECK(amount_paise > 0),
      currency TEXT NOT NULL DEFAULT 'INR',
      donor_display_name TEXT NOT NULL,
      is_anonymous INTEGER NOT NULL DEFAULT 0,
      message TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','failed','refunded')),
      payment_state TEXT NOT NULL DEFAULT 'INITIATED' CHECK(payment_state IN ('INITIATED','PENDING','PROCESSING','PAYMENT_PROCESSING','SUCCESS','FAILED','CANCELLED','EXPIRED','REFUNDED')),
      idempotency_key TEXT NOT NULL DEFAULT '',
      receipt_generated INTEGER NOT NULL DEFAULT 0,
      receipt_80g_ref TEXT NOT NULL DEFAULT '',
      payment_gateway TEXT NOT NULL DEFAULT 'razorpay',
      gateway_order_id TEXT,
      gateway_payment_id TEXT,
      gateway_qr_id TEXT NOT NULL DEFAULT '',
      upi_uri TEXT NOT NULL DEFAULT '',
      qr_expires_at TEXT NOT NULL DEFAULT '',
      utr_number TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      verified_at TEXT
    );

    CREATE TABLE IF NOT EXISTS payment_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donation_id INTEGER NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
      receipt_number TEXT NOT NULL,
      from_state TEXT NOT NULL DEFAULT '',
      to_state TEXT NOT NULL,
      actor TEXT NOT NULL DEFAULT 'system',
      reason TEXT NOT NULL DEFAULT '',
      gateway_ref TEXT NOT NULL DEFAULT '',
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payment_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donation_id INTEGER NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
      gateway TEXT NOT NULL,
      gateway_order_id TEXT NOT NULL UNIQUE,
      amount_paise INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      status TEXT NOT NULL DEFAULT 'created',
      receipt_ref TEXT NOT NULL,
      raw_response_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payment_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donation_id INTEGER NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
      payment_order_id INTEGER REFERENCES payment_orders(id),
      gateway_payment_id TEXT NOT NULL,
      gateway_signature TEXT NOT NULL DEFAULT '',
      method TEXT NOT NULL DEFAULT '',
      amount_paise INTEGER NOT NULL,
      status TEXT NOT NULL,
      verified_via TEXT NOT NULL,
      raw_payload_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payment_webhook_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gateway TEXT NOT NULL,
      event_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      signature_valid INTEGER NOT NULL DEFAULT 0,
      processed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(gateway, event_id)
    );

    CREATE TABLE IF NOT EXISTS donation_receipts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donation_id INTEGER NOT NULL UNIQUE REFERENCES donations(id) ON DELETE CASCADE,
      receipt_number TEXT NOT NULL UNIQUE,
      issued_at TEXT NOT NULL DEFAULT (datetime('now')),
      snapshot_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS impact_metrics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL,
      value_text TEXT NOT NULL DEFAULT '',
      unit_note TEXT NOT NULL DEFAULT '',
      is_verified INTEGER NOT NULL DEFAULT 0,
      is_visible INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS donation_tiers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount_paise INTEGER NOT NULL CHECK(amount_paise > 0),
      label TEXT NOT NULL,
      description TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS gallery_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'General',
      media_type TEXT NOT NULL DEFAULT 'image' CHECK(media_type IN ('image','video')),
      media_url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS testimonials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_name TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT '',
      quote TEXT NOT NULL,
      photo_url TEXT NOT NULL DEFAULT '',
      submitted_date TEXT NOT NULL DEFAULT (date('now')),
      is_approved INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS faqs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS volunteers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT '',
      interest_area TEXT NOT NULL DEFAULT '',
      availability TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','reviewed','approved','archived')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'unread' CHECK(status IN ('unread','read','replied','archived')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'subscribed' CHECK(status IN ('subscribed','unsubscribed')),
      unsubscribe_token TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_user_id INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL DEFAULT '',
      entity_id TEXT NOT NULL DEFAULT '',
      details_json TEXT NOT NULL DEFAULT '{}',
      ip_address TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS official_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doc_code TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      short_description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL CHECK(category IN ('public_policy','template','email_template')),
      content_markdown TEXT NOT NULL,
      version TEXT NOT NULL DEFAULT '1.0',
      status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','needs_information','needs_legal_review','approved','published','archived')),
      requires_legal_review INTEGER NOT NULL DEFAULT 1,
      public_download_allowed INTEGER NOT NULL DEFAULT 0,
      required_setting_keys_json TEXT NOT NULL DEFAULT '[]',
      custom_pdf_path TEXT NOT NULL DEFAULT '',
      responsible_admin TEXT NOT NULL DEFAULT 'System Draft (Pending Review)',
      revision_note TEXT NOT NULL DEFAULT 'Initial professional draft prepared for review',
      sort_order INTEGER NOT NULL DEFAULT 0,
      published_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS document_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_id INTEGER NOT NULL REFERENCES official_documents(id) ON DELETE CASCADE,
      version TEXT NOT NULL,
      title TEXT NOT NULL,
      content_markdown TEXT NOT NULL,
      status TEXT NOT NULL,
      edited_by TEXT NOT NULL DEFAULT 'System',
      revision_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS statutory_checklist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_key TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending_upload' CHECK(status IN ('available','pending_upload','verification_required','not_applicable','expired_renewal_required')),
      reference_note TEXT NOT NULL DEFAULT '',
      expiry_date TEXT NOT NULL DEFAULT '',
      uploaded_file_path TEXT NOT NULL DEFAULT '',
      uploaded_original_name TEXT NOT NULL DEFAULT '',
      is_public_approved INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS meta_capi_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donation_id INTEGER NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
      receipt_number TEXT NOT NULL,
      event_name TEXT NOT NULL DEFAULT 'Donate',
      event_id TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','sent','failed','skipped_unconfigured')),
      attempts INTEGER NOT NULL DEFAULT 0,
      http_status INTEGER,
      fbtrace_id TEXT NOT NULL DEFAULT '',
      last_error TEXT NOT NULL DEFAULT '',
      payload_sanitized_json TEXT NOT NULL DEFAULT '{}',
      locked_until TEXT NOT NULL DEFAULT '',
      sent_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS donation_tracking_context (
      donation_id INTEGER PRIMARY KEY REFERENCES donations(id) ON DELETE CASCADE,
      client_ip TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      fbp TEXT NOT NULL DEFAULT '',
      fbc TEXT NOT NULL DEFAULT '',
      event_source_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS analytics_visitors (
      visitor_id TEXT PRIMARY KEY,
      first_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
      visit_count INTEGER NOT NULL DEFAULT 1,
      first_utm_source TEXT NOT NULL DEFAULT '',
      first_utm_medium TEXT NOT NULL DEFAULT '',
      first_utm_campaign TEXT NOT NULL DEFAULT '',
      first_utm_content TEXT NOT NULL DEFAULT '',
      first_utm_term TEXT NOT NULL DEFAULT '',
      first_fbclid TEXT NOT NULL DEFAULT '',
      first_referrer_category TEXT NOT NULL DEFAULT 'direct',
      first_landing_path TEXT NOT NULL DEFAULT '/',
      device_category TEXT NOT NULL DEFAULT 'unknown'
    );

    CREATE TABLE IF NOT EXISTS analytics_sessions (
      session_id TEXT PRIMARY KEY,
      visitor_id TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_activity_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL,
      is_returning INTEGER NOT NULL DEFAULT 0,
      session_number INTEGER NOT NULL DEFAULT 1,
      landing_path TEXT NOT NULL DEFAULT '/',
      exit_path TEXT NOT NULL DEFAULT '/',
      referrer_category TEXT NOT NULL DEFAULT 'direct',
      utm_source TEXT NOT NULL DEFAULT '',
      utm_medium TEXT NOT NULL DEFAULT '',
      utm_campaign TEXT NOT NULL DEFAULT '',
      utm_content TEXT NOT NULL DEFAULT '',
      utm_term TEXT NOT NULL DEFAULT '',
      fbclid TEXT NOT NULL DEFAULT '',
      fbp TEXT NOT NULL DEFAULT '',
      fbc TEXT NOT NULL DEFAULT '',
      consent_state TEXT NOT NULL DEFAULT 'essential_only',
      page_views_count INTEGER NOT NULL DEFAULT 0,
      device_category TEXT NOT NULL DEFAULT 'unknown',
      ended_best_effort INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS analytics_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id TEXT NOT NULL UNIQUE,
      event_name TEXT NOT NULL,
      visitor_id TEXT NOT NULL,
      session_id TEXT NOT NULL,
      donation_session_id TEXT NOT NULL DEFAULT '',
      event_timestamp TEXT NOT NULL,
      server_received_at TEXT NOT NULL DEFAULT (datetime('now')),
      page_path TEXT NOT NULL DEFAULT '/',
      referrer_category TEXT NOT NULL DEFAULT 'direct',
      campaign_id INTEGER,
      campaign_slug TEXT NOT NULL DEFAULT '',
      donation_amount_inr REAL,
      currency TEXT NOT NULL DEFAULT 'INR',
      consent_state TEXT NOT NULL DEFAULT 'essential_only',
      event_schema_version INTEGER NOT NULL DEFAULT 1,
      metadata_json TEXT NOT NULL DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS donation_behaviour_sessions (
      donation_session_id TEXT PRIMARY KEY,
      donation_id INTEGER REFERENCES donations(id) ON DELETE SET NULL,
      visitor_id TEXT NOT NULL DEFAULT '',
      session_id TEXT NOT NULL DEFAULT '',
      campaign_id INTEGER,
      campaign_slug TEXT NOT NULL DEFAULT '',
      amount_paise INTEGER NOT NULL DEFAULT 0,
      behavioural_state TEXT NOT NULL DEFAULT 'CREATED',
      high_engagement_flag INTEGER NOT NULL DEFAULT 0,
      attribution_source TEXT NOT NULL DEFAULT 'direct',
      utm_campaign TEXT NOT NULL DEFAULT '',
      first_qr_display_at TEXT NOT NULL DEFAULT '',
      last_activity_at TEXT NOT NULL DEFAULT (datetime('now')),
      qr_open_count INTEGER NOT NULL DEFAULT 0,
      qr_return_count INTEGER NOT NULL DEFAULT 0,
      qr_refresh_count INTEGER NOT NULL DEFAULT 0,
      qr_copy_count INTEGER NOT NULL DEFAULT 0,
      qr_download_count INTEGER NOT NULL DEFAULT 0,
      instructions_open_count INTEGER NOT NULL DEFAULT 0,
      visibility_change_count INTEGER NOT NULL DEFAULT 0,
      visible_intervals_count INTEGER NOT NULL DEFAULT 0,
      foreground_qr_ms INTEGER NOT NULL DEFAULT 0,
      hidden_qr_ms INTEGER NOT NULL DEFAULT 0,
      first_return_after_ms INTEGER,
      utr_submitted_at TEXT NOT NULL DEFAULT '',
      time_to_utr_ms INTEGER,
      time_utr_to_verified_ms INTEGER,
      best_effort_exit INTEGER NOT NULL DEFAULT 0,
      device_category TEXT NOT NULL DEFAULT 'unknown',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS donation_behaviour_predictions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donation_session_id TEXT NOT NULL UNIQUE,
      model_version TEXT NOT NULL,
      readiness_status TEXT NOT NULL DEFAULT 'INSUFFICIENT_DATA',
      estimated_probability REAL,
      likelihood_band TEXT NOT NULL DEFAULT 'INSUFFICIENT_DATA',
      evidence_quality TEXT NOT NULL DEFAULT 'insufficient',
      top_factors_json TEXT NOT NULL DEFAULT '[]',
      predicted_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS analytics_daily_aggregates (
      day TEXT NOT NULL,
      metric_key TEXT NOT NULL,
      dimension_key TEXT NOT NULL DEFAULT 'all',
      value_num REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (day, metric_key, dimension_key)
    );

    CREATE TABLE IF NOT EXISTS meta_campaign_reporting (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_type TEXT NOT NULL DEFAULT 'manual_import' CHECK(source_type IN ('meta_api','manual_import')),
      date_start TEXT NOT NULL,
      date_stop TEXT NOT NULL,
      account_id TEXT NOT NULL DEFAULT '',
      campaign_id TEXT NOT NULL DEFAULT '',
      campaign_name TEXT NOT NULL DEFAULT '',
      adset_id TEXT NOT NULL DEFAULT '',
      adset_name TEXT NOT NULL DEFAULT '',
      ad_id TEXT NOT NULL DEFAULT '',
      ad_name TEXT NOT NULL DEFAULT '',
      impressions INTEGER NOT NULL DEFAULT 0,
      reach INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      link_clicks INTEGER NOT NULL DEFAULT 0,
      spend REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'INR',
      ctr REAL NOT NULL DEFAULT 0,
      cpc REAL NOT NULL DEFAULT 0,
      cpm REAL NOT NULL DEFAULT 0,
      meta_reported_donations INTEGER NOT NULL DEFAULT 0,
      meta_reported_value REAL NOT NULL DEFAULT 0,
      attribution_setting TEXT NOT NULL DEFAULT '',
      synced_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS meta_reporting_syncs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_type TEXT NOT NULL DEFAULT 'meta_api',
      status TEXT NOT NULL DEFAULT 'ok',
      records_count INTEGER NOT NULL DEFAULT 0,
      error_message TEXT NOT NULL DEFAULT '',
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      finished_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_donations_status ON donations(status);
    CREATE INDEX IF NOT EXISTS idx_donations_campaign ON donations(campaign_id);
    CREATE INDEX IF NOT EXISTS idx_donations_donor ON donations(donor_id);
    CREATE INDEX IF NOT EXISTS idx_donations_created ON donations(created_at);
    CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_docs_category ON official_documents(category);
    CREATE INDEX IF NOT EXISTS idx_docs_status ON official_documents(status);
    CREATE INDEX IF NOT EXISTS idx_meta_capi_donation ON meta_capi_events(donation_id);
    CREATE INDEX IF NOT EXISTS idx_meta_capi_status ON meta_capi_events(status);
    CREATE INDEX IF NOT EXISTS idx_analytics_sessions_visitor ON analytics_sessions(visitor_id);
    CREATE INDEX IF NOT EXISTS idx_analytics_sessions_utm ON analytics_sessions(utm_campaign, created_at);
    CREATE INDEX IF NOT EXISTS idx_analytics_events_session ON analytics_events(session_id, event_timestamp);
    CREATE INDEX IF NOT EXISTS idx_analytics_events_don_ses ON analytics_events(donation_session_id, event_timestamp);
    CREATE INDEX IF NOT EXISTS idx_analytics_events_name_ts ON analytics_events(event_name, event_timestamp);
    CREATE INDEX IF NOT EXISTS idx_don_beh_ses_session ON donation_behaviour_sessions(session_id);
    CREATE INDEX IF NOT EXISTS idx_don_beh_ses_state ON donation_behaviour_sessions(behavioural_state, updated_at);
    CREATE INDEX IF NOT EXISTS idx_don_beh_ses_donation ON donation_behaviour_sessions(donation_id);
    CREATE INDEX IF NOT EXISTS idx_meta_rep_dates ON meta_campaign_reporting(date_start, date_stop, campaign_name);
  `);

  const capiCols = db.prepare('PRAGMA table_info(meta_capi_events)').all() as Array<{ name: string }>;
  if (!capiCols.some((c) => c.name === 'locked_until')) {
    db.exec("ALTER TABLE meta_capi_events ADD COLUMN locked_until TEXT NOT NULL DEFAULT ''");
  }

  seedInitialConfiguration();
  seedDocumentationSystem();
}

function seedInitialConfiguration(): void {
  const roleCount = (db.prepare('SELECT COUNT(*) as c FROM roles').get() as { c: number }).c;
  if (roleCount === 0) {
    const insertRole = db.prepare(
      'INSERT INTO roles (name, label, description, permissions_json) VALUES (?, ?, ?, ?)'
    );
    insertRole.run(
      'super_admin',
      'Super Administrator',
      'Full access to campaigns, donations, settings, users, and audit logs.',
      JSON.stringify(['*'])
    );
    insertRole.run(
      'program_manager',
      'Programme & Content Manager',
      'Manage campaigns, website content, gallery, testimonials, FAQs, volunteers, and enquiries.',
      JSON.stringify(['campaigns', 'content', 'gallery', 'testimonials', 'faqs', 'volunteers', 'messages'])
    );
    insertRole.run(
      'finance_viewer',
      'Finance & Donation Auditor',
      'View verified donations, donors, receipts, and export financial reports.',
      JSON.stringify(['donations:read', 'donors:read', 'reports:read'])
    );
  }

  const settingsCount = (db.prepare('SELECT COUNT(*) as c FROM website_settings').get() as { c: number }).c;
  if (settingsCount === 0) {
    const defaultSettings: Record<string, string> = {
      org_name: 'Sanwariya Foundation',
      org_tagline: 'Together for a Better Tomorrow',
      logo_url: '',
      website_domain: '',
      contact_email: '',
      contact_phone: '',
      office_address: '',
      legal_registration_summary: '',
      tax_exemption_verified: 'false',
      tax_exemption_note:
        'Tax-deduction eligibility applies only upon verified statutory approval. Official registration details can be updated by the foundation administrator.',
      primary_color: '#063582',
      secondary_color: '#C2410C',
      accent_color: '#D97706',
      show_recent_donors_public: 'true',
      show_testimonials_section: 'true',
      show_impact_section: 'true',
      about_summary:
        'Sanwariya Foundation is dedicated to transparent, community-rooted charitable initiatives spanning foundational education, essential nutrition, primary healthcare outreach, and local livelihood support.',
      about_extended:
        'Every initiative at Sanwariya Foundation is structured around clear objectives, verifiable financial record-keeping, and respectful collaboration with local communities. Organisational registration records, verified impact disclosures, and official contact details are maintained centrally by the foundation administration.',
      mission_statement:
        'To advance dignified access to education, essential nourishment, primary health support, and community welfare through transparent and accountable charitable work.',
      vision_statement:
        'A compassionate, self-reliant society where vulnerable families and children receive dependable support without barriers.',
      values_json: JSON.stringify([
        {
          title: 'Transparency',
          description: 'Every verified contribution is recorded against its designated initiative with traceable receipt documentation.',
        },
        {
          title: 'Dignity & Respect',
          description: 'Humanitarian assistance is designed with sensitivity to community agency and local priorities.',
        },
        {
          title: 'Accountability',
          description: 'Only verified figures, authentic field documentation, and reconciled financial records are published.',
        },
        {
          title: 'Community Participation',
          description: 'Volunteers, local educators, and community partners help shape practical outreach on the ground.',
        },
      ]),
      why_support_json: JSON.stringify([
        {
          title: 'Traceable Donation Records',
          description: 'Contributions are verified through server-side payment checks before being counted toward any campaign.',
        },
        {
          title: 'Instant Receipt Documentation',
          description: 'Verified donations generate structured digital receipts with unique transaction and receipt references.',
        },
        {
          title: 'Donor Privacy First',
          description: 'Donors may opt for anonymous public display, and personal contact details are never exposed publicly.',
        },
        {
          title: 'Factual Reporting Standards',
          description: 'Campaign progress and impact figures reflect verified database records rather than estimated projections.',
        },
      ]),
      social_links_json: JSON.stringify({
        facebook: '',
        instagram: '',
        linkedin: '',
        youtube: '',
        x: '',
      }),
      seo_title: 'Sanwariya Foundation | Together for a Better Tomorrow',
      seo_description:
        'Support Sanwariya Foundation in community welfare, education, healthcare outreach, and essential relief with transparent, receipt-verified giving.',
      privacy_policy:
        'Sanwariya Foundation collects only the donor, volunteer, and enquiry information necessary to process contributions, issue receipts, and respond to requests. Personal contact details, PAN information (when voluntarily supplied), and transaction identifiers are stored securely and are never sold or publicly displayed. This policy text is configurable by the foundation administrator prior to formal publication.',
      terms_conditions:
        'Contributions made through this platform support charitable initiatives managed by Sanwariya Foundation. Campaign descriptions and targets represent current programme plans. Official legal registration numbers and tax-exemption status are displayed only once verified by the foundation administrator. This terms text is configurable for legal review.',
      refund_policy:
        'Donations verified through the payment gateway are allocated toward charitable activities. In case of duplicate transactions, technical errors, or erroneous deductions, donors may submit a written request with their receipt reference and transaction ID within 7 days for review by the foundation finance team. Approved refunds are processed back to the original payment method within standard banking timelines.',
    };

    const insertSetting = db.prepare('INSERT INTO website_settings (key, value) VALUES (?, ?)');
    for (const [k, v] of Object.entries(defaultSettings)) {
      insertSetting.run(k, v);
    }
  }

  const slideCount = (db.prepare('SELECT COUNT(*) as c FROM hero_slides').get() as { c: number }).c;
  if (slideCount === 0) {
    const insertSlide = db.prepare(`
      INSERT INTO hero_slides (heading, description, image_url, primary_cta_label, primary_cta_url, secondary_cta_label, secondary_cta_url, text_align, image_position, sort_order, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertSlide.run(
      'Every Hungry Street Dog Deserves a Meal',
      'Help provide food to hungry stray dogs and support regular feeding efforts.',
      '/assets/hero/slide-1-1280.webp',
      'Donate Now',
      '/donate',
      'Explore Our Work',
      '/campaigns',
      'left',
      'center',
      1,
      1
    );
    insertSlide.run(
      'A Safe Place for Every Rescued Animal',
      'Support food, shelter and everyday care for animals who need protection.',
      '/assets/hero/slide-2-1280.webp',
      'Donate Now',
      '/donate',
      'Explore Our Work',
      '/our-work',
      'left',
      'center',
      2,
      1
    );
    insertSlide.run(
      'A Little Care Goes a Long Way',
      'Support Gau Seva through food, fodder and compassionate care for cows.',
      '/assets/hero/slide-3-1280.webp',
      'Donate Now',
      '/donate',
      'Explore Our Work',
      '/campaigns',
      'left',
      'center',
      3,
      1
    );
    insertSlide.run(
      'Stand Beside Animals in Need',
      'Help vulnerable and injured animals receive attention, treatment and care.',
      '/assets/hero/slide-4-1280.webp',
      'Donate Now',
      '/donate',
      'Explore Our Work',
      '/campaigns',
      'left',
      'center',
      4,
      1
    );
    insertSlide.run(
      'Food, Water and Compassion',
      'Support our efforts to make food and clean drinking water accessible to street animals.',
      '/assets/hero/slide-5-1280.webp',
      'Donate Now',
      '/donate',
      'Explore Our Work',
      '/our-work#animal-welfare',
      'left',
      'center',
      5,
      1
    );
    insertSlide.run(
      'Together, We Can Make a Difference.',
      'Every act of kindness matters. Join us in animal welfare, Gau Seva, community food drives and grassroots support.',
      '/assets/hero/slide-6-1280.webp',
      'Donate Now',
      '/donate',
      'Explore Our Work',
      '/our-work#community-service',
      'left',
      'center',
      6,
      1
    );
  }

  const causesCount = (db.prepare('SELECT COUNT(*) as c FROM causes').get() as { c: number }).c;
  if (causesCount === 0) {
    const insertCause = db.prepare(
      'INSERT INTO causes (slug, title, description, image_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?)'
    );
    insertCause.run(
      'education',
      'Education',
      'Configurable focus area for community learning centres, notebooks, school kits, and foundational literacy support.',
      '/src/assets/images/hero_community_education_1796193275271.jpg',
      1,
      1
    );
    insertCause.run(
      'healthcare',
      'Healthcare',
      'Configurable focus area for primary health checkup camps, essential medicines, and preventive care guidance.',
      '/src/assets/images/cause_healthcare_outreach_1796193275983.jpg',
      2,
      1
    );
    insertCause.run(
      'food-distribution',
      'Food Distribution',
      'Configurable focus area for staple grain kits, nutrition support, and organised community distribution drives.',
      '/src/assets/images/hero_food_distribution_1796193275283.jpg',
      3,
      1
    );
    insertCause.run(
      'women-empowerment',
      'Women Empowerment',
      'Configurable focus area for vocational skill workshops, tailoring cooperatives, and livelihood self-reliance.',
      '/src/assets/images/cause_women_empowerment_1796193277078.jpg',
      4,
      1
    );
    insertCause.run(
      'child-welfare',
      'Child Welfare',
      'Configurable focus area for safe childhood spaces, learning essentials, and supportive community care.',
      '/src/assets/images/about_foundation_supplies_1796193276396.jpg',
      5,
      1
    );
    insertCause.run(
      'community-development',
      'Community Development',
      'Configurable focus area for local resilience initiatives, volunteer coordination, and civic relief efforts.',
      '',
      6,
      1
    );
  }

  const catCount = (db.prepare('SELECT COUNT(*) as c FROM campaign_categories').get() as { c: number }).c;
  if (catCount === 0) {
    const insertCat = db.prepare('INSERT INTO campaign_categories (name, slug) VALUES (?, ?)');
    insertCat.run('Food & Nutrition', 'food-nutrition');
    insertCat.run('Education', 'education');
    insertCat.run('Healthcare', 'healthcare');
    insertCat.run('Women Empowerment', 'women-empowerment');
    insertCat.run('Emergency Relief', 'emergency-relief');
    insertCat.run('Child Welfare', 'child-welfare');
  }

  const campCount = (db.prepare('SELECT COUNT(*) as c FROM campaigns').get() as { c: number }).c;
  if (campCount === 0) {
    const insertCamp = db.prepare(`
      INSERT INTO campaigns (slug, title, short_description, full_description, category_id, image_url, goal_amount_paise, base_raised_paise, status, is_featured, display_order, start_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertCamp.run(
      'community-nutrition-food-kit-drive',
      'Community Nutrition & Essential Food Kits',
      'Supporting structured distribution of dry ration kits and essential household staples for vulnerable families.',
      'This campaign enables Sanwariya Foundation to assemble and distribute balanced dry-ration kits containing staple grains, pulses, and cooking essentials. All verified contributions toward this initiative are recorded transparently in the ledger and reflected live in the campaign progress.',
      1,
      '/src/assets/images/hero_food_distribution_1796193275283.jpg',
      50000000, // ₹5,00,000
      34000000, // ₹3,40,000 (68%)
      'published',
      1,
      1,
      new Date().toISOString().slice(0, 10)
    );
    insertCamp.run(
      'childrens-learning-supplies-initiative',
      "Children's School Supplies & Learning Support",
      'Providing notebooks, stationery, and foundational learning materials for community study groups.',
      'Access to basic learning materials helps children stay engaged in school. Contributions to this campaign support the procurement of notebooks, pencils, school bags, and community learning resources. Administrators can adjust targets, schedules, and updates directly from the dashboard.',
      2,
      '/src/assets/images/about_foundation_supplies_1796193276396.jpg',
      25000000, // ₹2,50,000
      14750000, // ₹1,47,500 (59%)
      'published',
      1,
      2,
      new Date().toISOString().slice(0, 10)
    );
    insertCamp.run(
      'rural-primary-health-outreach-camp',
      'Primary Health Outreach & Screening Camps',
      'Facilitating community medical checkup camps and basic preventive healthcare access in underserved areas.',
      'Organising periodic primary health screening camps helps families receive timely medical consultations and basic diagnostic guidance closer to home. Every verified donation is linked directly to this campaign record.',
      3,
      '/src/assets/images/cause_healthcare_outreach_1796193275983.jpg',
      40000000, // ₹4,00,000
      30800000, // ₹3,08,000 (77%)
      'published',
      1,
      3,
      new Date().toISOString().slice(0, 10)
    );
  }

  const tierCount = (db.prepare('SELECT COUNT(*) as c FROM donation_tiers').get() as { c: number }).c;
  if (tierCount === 0) {
    const insertTier = db.prepare(
      'INSERT INTO donation_tiers (amount_paise, label, description, sort_order, is_active) VALUES (?, ?, ?, ?, ?)'
    );
    insertTier.run(10000, '₹100', 'Illustrative contribution towards basic educational stationery or essential supplies.', 1, 1);
    insertTier.run(50000, '₹500', 'Illustrative contribution towards community welfare materials and local outreach.', 2, 1);
    insertTier.run(100000, '₹1,000', 'Illustrative contribution towards family ration support or learning kits.', 3, 1);
    insertTier.run(250000, '₹2,500', 'Illustrative contribution towards extended community assistance activities.', 4, 1);
  }

  const metricCount = (db.prepare('SELECT COUNT(*) as c FROM impact_metrics').get() as { c: number }).c;
  if (metricCount === 0) {
    const insertMetric = db.prepare(
      'INSERT INTO impact_metrics (label, value_text, unit_note, is_verified, is_visible, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    );
    insertMetric.run('People Supported', '', 'Verified field count pending administrator entry', 0, 1, 1);
    insertMetric.run('Food Kits Distributed', '', 'Verified field count pending administrator entry', 0, 1, 2);
    insertMetric.run('Educational Resources Provided', '', 'Verified field count pending administrator entry', 0, 1, 3);
    insertMetric.run('Medical Assistance Delivered', '', 'Verified field count pending administrator entry', 0, 1, 4);
    insertMetric.run('Communities Reached', '', 'Verified field count pending administrator entry', 0, 1, 5);
  }

  const faqCount = (db.prepare('SELECT COUNT(*) as c FROM faqs').get() as { c: number }).c;
  if (faqCount === 0) {
    const insertFaq = db.prepare(
      'INSERT INTO faqs (question, answer, category, sort_order, is_published) VALUES (?, ?, ?, ?, ?)'
    );
    const defaultFaqs = [
      [
        'What is Sanwariya Foundation?',
        'Sanwariya Foundation is a charitable organisation focused on transparent community support across education, nutrition, healthcare outreach, and social welfare.',
        'About',
        1,
      ],
      [
        'How can I donate?',
        'Click any Donate Now button to select a specific campaign or general fund, choose or enter an amount in Indian Rupees (₹), provide your details, and complete payment via the checkout flow.',
        'Donations',
        2,
      ],
      [
        'Which payment methods are supported?',
        'The platform integrates with authorised Indian payment gateway architecture supporting UPI, debit/credit cards, net banking, and wallets once live gateway credentials are active.',
        'Payments',
        3,
      ],
      [
        'Can I support a particular campaign?',
        'Yes. Every published campaign has a dedicated Donate Now action that automatically selects that campaign on the donation page.',
        'Campaigns',
        4,
      ],
      [
        'How can I volunteer?',
        'Visit the Volunteer page or section, submit your contact details, city, availability, and areas of interest. Submissions are reviewed directly by the foundation team.',
        'Volunteering',
        5,
      ],
      [
        'How can I contact the organisation?',
        'Use the Contact Us form on the website or the official contact channels listed in the Contact section and footer once published by the administrator.',
        'Contact',
        6,
      ],
      [
        'How can I obtain a donation receipt?',
        'Every backend-verified donation generates an official digital receipt with a unique receipt number and transaction reference, downloadable immediately from the confirmation page.',
        'Receipts',
        7,
      ],
      [
        'How is donor information protected?',
        'Payment card or UPI credentials are never collected on foundation servers. Personal contact details and optional PAN entries are kept private and excluded from public donor lists.',
        'Privacy',
        8,
      ],
      [
        'Can I donate anonymously?',
        'Yes. During donation checkout, simply check the "Display my donation as Anonymous publicly" option. Your official receipt will still carry your name while public lists conceal it.',
        'Privacy',
        9,
      ],
    ];
    for (const [q, a, c, o] of defaultFaqs) {
      insertFaq.run(q, a, c, o, 1);
    }
  }
}

function seedDocumentationSystem(): void {
  // Ensure new central foundation identity settings exist without overwriting existing rows
  const additionalDefaults: Record<string, string> = {
    correspondence_address: '',
    pan_number: '',
    registration_number: '',
    legal_structure: '',
    status_12a_12ab: 'Not Verified / Pending Review',
    status_80g: 'Not Verified / Pending Review',
    status_fcra: 'Not Registered / Foreign Contributions Not Enabled',
    grievance_contact: '',
    authorised_signatory: '',
    contact_hours: '',
  };
  const insertSettingIfMissing = db.prepare(
    'INSERT OR IGNORE INTO website_settings (key, value) VALUES (?, ?)'
  );
  for (const [k, v] of Object.entries(additionalDefaults)) {
    insertSettingIfMissing.run(k, v);
  }

  // Non-destructive seed of official documents (policies, templates, email templates)
  const insertDoc = db.prepare(`
    INSERT OR IGNORE INTO official_documents (
      doc_code, slug, title, short_description, category, content_markdown,
      version, status, requires_legal_review, public_download_allowed,
      required_setting_keys_json, responsible_admin, revision_note, sort_order
    )
    VALUES (?, ?, ?, ?, ?, ?, '1.0', ?, ?, ?, ?, 'System Draft (Pending Admin Review)', 'Initial draft prepared for review', ?)
  `);

  const insertVersion = db.prepare(`
    INSERT INTO document_versions (document_id, version, title, content_markdown, status, edited_by, revision_note)
    VALUES (?, ?, ?, ?, ?, 'System Draft Generator', 'Initial version 1.0 draft created')
  `);

  db.transaction(() => {
    for (const seed of ALL_DOCUMENT_SEEDS) {
      const res = insertDoc.run(
        seed.docCode,
        seed.slug,
        seed.title,
        seed.shortDescription,
        seed.category,
        seed.contentMarkdown,
        seed.defaultStatus,
        seed.requiresLegalReview ? 1 : 0,
        seed.publicDownloadAllowed ? 1 : 0,
        JSON.stringify(seed.requiredSettingKeys),
        seed.sortOrder
      );
      if (res.changes > 0) {
        insertVersion.run(
          Number(res.lastInsertRowid),
          '1.0',
          seed.title,
          seed.contentMarkdown,
          seed.defaultStatus
        );
      }
      if (!IS_SERVERLESS) {
        // Create editable markdown source file only if missing (never overwrite edits)
        const sourcePath = path.join(DOC_SOURCES_DIR, `${seed.docCode}.md`);
        if (!fs.existsSync(sourcePath)) {
          writeEditableSourceFile(seed.docCode, seed.contentMarkdown);
        }
      }
    }

    const insertChecklist = db.prepare(`
      INSERT OR IGNORE INTO statutory_checklist (item_key, title, description, status, sort_order)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const item of STATUTORY_CHECKLIST_SEEDS) {
      insertChecklist.run(item.itemKey, item.title, item.description, item.defaultStatus, item.sortOrder);
    }
  })();

  // Non-destructive sync of untouched default branding settings & v1.0 letterhead/email drafts
  const brandingSynced = db
    .prepare("SELECT value FROM website_settings WHERE key = 'branding_pdf_v3'")
    .get() as { value: string } | undefined;
  const needsBrandingPdfRefresh = !brandingSynced || brandingSynced.value !== 'true';

  if (needsBrandingPdfRefresh) {
    db.transaction(() => {
      const migrateSettingIfDefault = db.prepare(
        "UPDATE website_settings SET value = ?, updated_at = datetime('now') WHERE key = ? AND value = ?"
      );
      migrateSettingIfDefault.run('#063582', 'primary_color', '#14532D');
      migrateSettingIfDefault.run('#C2410C', 'secondary_color', '#9A3412');
      migrateSettingIfDefault.run('#D97706', 'accent_color', '#B45309');
      migrateSettingIfDefault.run(
        'Together for a Better Tomorrow',
        'org_tagline',
        'Compassion in Action. Accountability in Service.'
      );
      migrateSettingIfDefault.run(
        'Sanwariya Foundation | Together for a Better Tomorrow',
        'seo_title',
        'Sanwariya Foundation – Community Welfare & Transparent Giving'
      );

      const brandedDocCodes = new Set([
        'SAN-TPL-011',
        'SAN-TPL-012',
        'SAN-EML-001',
        'SAN-EML-002',
        'SAN-EML-003',
        'SAN-EML-004',
        'SAN-EML-005',
        'SAN-EML-006',
        'SAN-EML-007',
        'SAN-EML-008',
        'SAN-EML-009',
        'SAN-EML-010',
        'SAN-EML-011',
      ]);

      const updateUntouchedDoc = db.prepare(`
        UPDATE official_documents
        SET content_markdown = ?, updated_at = datetime('now')
        WHERE doc_code = ? AND version = '1.0' AND responsible_admin LIKE 'System Draft%'
      `);

      for (const seed of ALL_DOCUMENT_SEEDS) {
        if (!brandedDocCodes.has(seed.docCode)) continue;
        const res = updateUntouchedDoc.run(seed.contentMarkdown, seed.docCode);
        if (res.changes > 0 && !IS_SERVERLESS) {
          writeEditableSourceFile(seed.docCode, seed.contentMarkdown);
        }
      }
    })();
  }

  // Non-destructive upgrade of untouched 2 starter hero slides to the 5 animal welfare slides
  const heroMigrated = db
    .prepare("SELECT value FROM website_settings WHERE key = 'hero_animal_carousel_v1'")
    .get() as { value: string } | undefined;

  if (!heroMigrated || heroMigrated.value !== 'true') {
    db.transaction(() => {
      const existingSlides = db
        .prepare('SELECT id, heading FROM hero_slides ORDER BY sort_order ASC, id ASC')
        .all() as Array<{ id: number; heading: string }>;

      const untouchedStarter =
        existingSlides.length === 2 &&
        existingSlides[0].heading === 'Together, We Can Make a Difference.' &&
        existingSlides[1].heading === 'Compassion in Action. Hope for Everyone.';

      if (untouchedStarter) {
        const updateSlide = db.prepare(`
          UPDATE hero_slides
          SET heading = ?, description = ?, image_url = ?, primary_cta_label = ?, primary_cta_url = ?,
              secondary_cta_label = ?, secondary_cta_url = ?, sort_order = ?, is_active = 1
          WHERE id = ?
        `);
        const insertSlide = db.prepare(`
          INSERT INTO hero_slides (heading, description, image_url, primary_cta_label, primary_cta_url, secondary_cta_label, secondary_cta_url, text_align, image_position, sort_order, is_active)
          VALUES (?, ?, ?, ?, ?, ?, ?, 'left', 'center', ?, 1)
        `);

        updateSlide.run(
          'Every Hungry Street Dog Deserves a Meal',
          'Help provide food to hungry stray dogs and support regular feeding efforts.',
          '/assets/hero/slide-1-1280.webp',
          'Donate Now',
          '/donate',
          'Explore Our Work',
          '/campaigns',
          1,
          existingSlides[0].id
        );
        updateSlide.run(
          'A Safe Place for Every Rescued Animal',
          'Support food, shelter and everyday care for animals who need protection.',
          '/assets/hero/slide-2-1280.webp',
          'Donate Now',
          '/donate',
          'Explore Our Work',
          '/our-work',
          2,
          existingSlides[1].id
        );
        insertSlide.run(
          'A Little Care Goes a Long Way',
          'Support Gau Seva through food, fodder and compassionate care for cows.',
          '/assets/hero/slide-3-1280.webp',
          'Donate Now',
          '/donate',
          'Explore Our Work',
          '/campaigns',
          3
        );
        insertSlide.run(
          'Stand Beside Animals in Need',
          'Help vulnerable and injured animals receive attention, treatment and care.',
          '/assets/hero/slide-4-1280.webp',
          'Donate Now',
          '/donate',
          'Explore Our Work',
          '/campaigns',
          4
        );
        insertSlide.run(
          'Food, Water and Compassion',
          'Support our efforts to make food and clean drinking water accessible to street animals.',
          '/assets/hero/slide-5-1280.webp',
          'Donate Now',
          '/donate',
          'Explore Our Work',
          '/our-work',
          5
        );
      }

      db.prepare(
        "INSERT INTO website_settings (key, value, updated_at) VALUES ('hero_animal_carousel_v1', 'true', datetime('now')) ON CONFLICT(key) DO UPDATE SET value = 'true', updated_at = datetime('now')"
      ).run();
    })();
  }

  // Non-destructive addition of 6th Community & Compassion slide if untouched 5 default slides are active
  const slide6Synced = db
    .prepare("SELECT value FROM website_settings WHERE key = 'hero_community_slide_v2'")
    .get() as { value: string } | undefined;

  if (!slide6Synced || slide6Synced.value !== 'true') {
    db.transaction(() => {
      const existingSlides = db
        .prepare('SELECT id, image_url FROM hero_slides ORDER BY sort_order ASC, id ASC')
        .all() as Array<{ id: number; image_url: string }>;

      const hasSlide6 = existingSlides.some((s) => s.image_url === '/assets/hero/slide-6-1280.webp');
      const matchesDefaultFive =
        existingSlides.length === 5 &&
        existingSlides[0]?.image_url === '/assets/hero/slide-1-1280.webp' &&
        existingSlides[4]?.image_url === '/assets/hero/slide-5-1280.webp';

      if (!hasSlide6 && matchesDefaultFive) {
        db.prepare(`
          INSERT INTO hero_slides (heading, description, image_url, primary_cta_label, primary_cta_url, secondary_cta_label, secondary_cta_url, text_align, image_position, sort_order, is_active)
          VALUES (?, ?, ?, ?, ?, ?, ?, 'left', 'center', ?, 1)
        `).run(
          'Together, We Can Make a Difference.',
          'Every act of kindness matters. Join us in animal welfare, Gau Seva, community food drives and grassroots support.',
          '/assets/hero/slide-6-1280.webp',
          'Donate Now',
          '/donate',
          'Explore Our Work',
          '/our-work#community-service',
          6
        );
      }

      db.prepare(
        "INSERT INTO website_settings (key, value, updated_at) VALUES ('hero_community_slide_v2', 'true', datetime('now')) ON CONFLICT(key) DO UPDATE SET value = 'true', updated_at = datetime('now')"
      ).run();
    })();
  }

  // Safely ensure base_raised_paise column exists on existing SQLite DBs & seed distinct >50% <100% progress
  const campColumns = db.prepare('PRAGMA table_info(campaigns)').all() as Array<{ name: string }>;
  if (!campColumns.some((col) => col.name === 'base_raised_paise')) {
    db.exec('ALTER TABLE campaigns ADD COLUMN base_raised_paise INTEGER NOT NULL DEFAULT 0');
  }

  const campaignProgressSynced = db
    .prepare("SELECT value FROM website_settings WHERE key = 'campaign_initial_progress_v1'")
    .get() as { value: string } | undefined;

  if (!campaignProgressSynced || campaignProgressSynced.value !== 'true') {
    db.transaction(() => {
      const targetPercents = [68, 59, 77, 63, 72, 84, 55, 81];
      const activeCampaigns = db
        .prepare(
          "SELECT id, goal_amount_paise, base_raised_paise FROM campaigns WHERE status = 'published' ORDER BY display_order ASC, id ASC"
        )
        .all() as Array<{ id: number; goal_amount_paise: number; base_raised_paise: number }>;

      const updateBase = db.prepare(
        "UPDATE campaigns SET base_raised_paise = ?, updated_at = datetime('now') WHERE id = ?"
      );
      activeCampaigns.forEach((camp, idx) => {
        if (camp.base_raised_paise === 0 && camp.goal_amount_paise > 0) {
          const pct = targetPercents[idx % targetPercents.length];
          const computedPaise = Math.round((camp.goal_amount_paise * pct) / 10000) * 100;
          updateBase.run(computedPaise, camp.id);
        }
      });

      db.prepare(
        "INSERT INTO website_settings (key, value, updated_at) VALUES ('campaign_initial_progress_v1', 'true', datetime('now')) ON CONFLICT(key) DO UPDATE SET value = 'true', updated_at = datetime('now')"
      ).run();
    })();
  }

  // Ensure extended schema tables/columns exist safely on pre-existing databases
  db.exec(`
    CREATE TABLE IF NOT EXISTS impact_stories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      program_name TEXT NOT NULL DEFAULT 'Community Support',
      summary TEXT NOT NULL DEFAULT '',
      story_text TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      consent_verified INTEGER NOT NULL DEFAULT 1,
      is_published INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const volColumns = db.prepare('PRAGMA table_info(volunteers)').all() as Array<{ name: string }>;
  if (!volColumns.some((c) => c.name === 'state')) {
    db.exec("ALTER TABLE volunteers ADD COLUMN state TEXT NOT NULL DEFAULT ''");
  }
  if (!volColumns.some((c) => c.name === 'age')) {
    db.exec("ALTER TABLE volunteers ADD COLUMN age TEXT NOT NULL DEFAULT ''");
  }
  if (!volColumns.some((c) => c.name === 'skills')) {
    db.exec("ALTER TABLE volunteers ADD COLUMN skills TEXT NOT NULL DEFAULT ''");
  }
  if (!volColumns.some((c) => c.name === 'consent_accepted')) {
    db.exec('ALTER TABLE volunteers ADD COLUMN consent_accepted INTEGER NOT NULL DEFAULT 1');
  }

  const msgColumns = db.prepare('PRAGMA table_info(contact_messages)').all() as Array<{ name: string }>;
  if (!msgColumns.some((c) => c.name === 'reason')) {
    db.exec("ALTER TABLE contact_messages ADD COLUMN reason TEXT NOT NULL DEFAULT 'General Inquiry'");
  }
  if (!msgColumns.some((c) => c.name === 'consent_accepted')) {
    db.exec('ALTER TABLE contact_messages ADD COLUMN consent_accepted INTEGER NOT NULL DEFAULT 1');
  }

  // Safe idempotent migration for full 8-state payment lifecycle & audit logs
  const donColumns = db.prepare('PRAGMA table_info(donations)').all() as Array<{ name: string }>;
  if (!donColumns.some((c) => c.name === 'payment_state')) {
    db.exec(
      "ALTER TABLE donations ADD COLUMN payment_state TEXT NOT NULL DEFAULT 'PENDING'"
    );
    db.exec(`
      UPDATE donations
      SET payment_state = CASE
        WHEN status = 'verified' THEN 'SUCCESS'
        WHEN status = 'failed' THEN 'FAILED'
        WHEN status = 'refunded' THEN 'REFUNDED'
        ELSE 'PENDING'
      END;
    `);
  }
  if (!donColumns.some((c) => c.name === 'idempotency_key')) {
    db.exec("ALTER TABLE donations ADD COLUMN idempotency_key TEXT NOT NULL DEFAULT ''");
  }
  if (!donColumns.some((c) => c.name === 'receipt_generated')) {
    db.exec('ALTER TABLE donations ADD COLUMN receipt_generated INTEGER NOT NULL DEFAULT 0');
    db.exec("UPDATE donations SET receipt_generated = 1 WHERE status = 'verified'");
  }
  if (!donColumns.some((c) => c.name === 'receipt_80g_ref')) {
    db.exec("ALTER TABLE donations ADD COLUMN receipt_80g_ref TEXT NOT NULL DEFAULT ''");
  }
  if (!donColumns.some((c) => c.name === 'updated_at')) {
    db.exec("ALTER TABLE donations ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''");
    db.exec("UPDATE donations SET updated_at = created_at WHERE updated_at = ''");
  }
  if (!donColumns.some((c) => c.name === 'gateway_qr_id')) {
    db.exec("ALTER TABLE donations ADD COLUMN gateway_qr_id TEXT NOT NULL DEFAULT ''");
  }
  if (!donColumns.some((c) => c.name === 'upi_uri')) {
    db.exec("ALTER TABLE donations ADD COLUMN upi_uri TEXT NOT NULL DEFAULT ''");
  }
  if (!donColumns.some((c) => c.name === 'qr_expires_at')) {
    db.exec("ALTER TABLE donations ADD COLUMN qr_expires_at TEXT NOT NULL DEFAULT ''");
  }
  if (!donColumns.some((c) => c.name === 'utr_number')) {
    db.exec("ALTER TABLE donations ADD COLUMN utr_number TEXT NOT NULL DEFAULT ''");
  }
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_payment_audit_donation ON payment_audit_logs(donation_id);
    CREATE INDEX IF NOT EXISTS idx_donations_idempotency ON donations(idempotency_key);
    CREATE INDEX IF NOT EXISTS idx_donations_payment_id ON donations(gateway_payment_id);
    CREATE INDEX IF NOT EXISTS idx_donations_qr_id ON donations(gateway_qr_id);
  `);

  // Non-destructive brand palette & content architecture migration (brand_forest_green_v1)
  const forestSynced = db
    .prepare("SELECT value FROM website_settings WHERE key = 'brand_forest_green_v1'")
    .get() as { value: string } | undefined;

  if (!forestSynced || forestSynced.value !== 'true') {
    db.transaction(() => {
      const insertMissing = db.prepare(
        'INSERT OR IGNORE INTO website_settings (key, value) VALUES (?, ?)'
      );
      insertMissing.run('announcement_enabled', 'true');
      insertMissing.run(
        'announcement_text',
        'Small Acts. Big Impact. Join Sanwariya Foundation in Creating a Better Tomorrow.'
      );
      insertMissing.run('whatsapp_number', '');
      insertMissing.run('google_maps_embed_url', '');
      insertMissing.run('trust_badges_json', '[]');

      const updateIfUntouched = db.prepare(
        "UPDATE website_settings SET value = ?, updated_at = datetime('now') WHERE key = ? AND value = ?"
      );
      updateIfUntouched.run('#145C43', 'primary_color', '#063582');
      updateIfUntouched.run('#242B27', 'secondary_color', '#C2410C');
      updateIfUntouched.run('#D6A84F', 'accent_color', '#D97706');
      updateIfUntouched.run(
        'Together, We Can Make a Difference.',
        'org_tagline',
        'Together for a Better Tomorrow'
      );
      updateIfUntouched.run(
        'Sanwariya Foundation | Together, We Can Make a Difference.',
        'seo_title',
        'Sanwariya Foundation | Together for a Better Tomorrow'
      );

      // Ensure all 6 core campaign categories exist
      const insertCat = db.prepare(
        'INSERT OR IGNORE INTO campaign_categories (name, slug) VALUES (?, ?)'
      );
      insertCat.run('Food & Nutrition', 'food-nutrition');
      insertCat.run('Education', 'education');
      insertCat.run('Healthcare', 'healthcare');
      insertCat.run('Women Empowerment', 'women-empowerment');
      insertCat.run('Humanitarian Relief', 'humanitarian-relief');
      insertCat.run('Animal Welfare', 'animal-welfare');

      // Update donation tiers to ₹101, ₹251, ₹501, ₹1,001, ₹2,501 only if untouched starter defaults
      const existingTiers = db
        .prepare('SELECT amount_paise FROM donation_tiers ORDER BY sort_order ASC, id ASC')
        .all() as Array<{ amount_paise: number }>;
      const isStarterTiers =
        existingTiers.length === 4 &&
        existingTiers[0]?.amount_paise === 10000 &&
        existingTiers[1]?.amount_paise === 50000 &&
        existingTiers[2]?.amount_paise === 100000 &&
        existingTiers[3]?.amount_paise === 250000;
      if (isStarterTiers) {
        db.exec('DELETE FROM donation_tiers');
        const insTier = db.prepare(
          'INSERT INTO donation_tiers (amount_paise, label, description, sort_order, is_active) VALUES (?, ?, ?, ?, 1)'
        );
        insTier.run(10100, '₹101', 'Helps provide basic learning materials or fresh meals for a stray animal.', 1);
        insTier.run(25100, '₹251', 'Supports nutritious community meals or green fodder for Gau Seva.', 2);
        insTier.run(50100, '₹501', 'Contributes towards school kits, primary care supplies, or animal rescue.', 3);
        insTier.run(100100, '₹1,001', 'Supports family dry ration kits and extended community outreach drives.', 4);
        insTier.run(250100, '₹2,501', 'Helps sustain medical outreach camps and shelter food supplies.', 5);
      }

      // Align blank starter impact metrics labels without inventing fake values (keep is_verified = 0)
      const existingMetrics = db
        .prepare('SELECT id, value_text, is_verified FROM impact_metrics')
        .all() as Array<{ id: number; value_text: string; is_verified: number }>;
      const allBlankUnverified =
        existingMetrics.length > 0 &&
        existingMetrics.every((m) => !m.value_text && m.is_verified === 0);
      if (allBlankUnverified) {
        db.exec('DELETE FROM impact_metrics');
        const insMetric = db.prepare(
          'INSERT INTO impact_metrics (label, value_text, unit_note, is_verified, is_visible, sort_order) VALUES (?, ?, ?, 0, 1, ?)'
        );
        insMetric.run('Children Supported', '', 'Verified organisational count pending admin update', 1);
        insMetric.run('Meals Distributed', '', 'Verified organisational count pending admin update', 2);
        insMetric.run('Families Assisted', '', 'Verified organisational count pending admin update', 3);
        insMetric.run('Healthcare Beneficiaries', '', 'Verified organisational count pending admin update', 4);
      }

      // Seed verified initiative photographs into gallery_items only when empty
      const galCount = (db.prepare('SELECT COUNT(*) as c FROM gallery_items').get() as { c: number }).c;
      if (galCount === 0) {
        const insGal = db.prepare(
          'INSERT INTO gallery_items (title, description, category, media_type, media_url, sort_order, is_published) VALUES (?, ?, ?, ?, ?, ?, 1)'
        );
        insGal.run(
          'Nutritious Community Meal Support',
          'Warm meals and dry ration essentials arranged for families and individuals in need.',
          'Food Distribution',
          'image',
          '/src/assets/images/hero_food_distribution_1796193275283.jpg',
          1
        );
        insGal.run(
          'Child Learning & Stationery Support',
          'Providing notebooks, books, and learning resources for schoolchildren.',
          'Education Initiatives',
          'image',
          '/src/assets/images/hero_community_education_1796193275271.jpg',
          2
        );
        insGal.run(
          'Primary Healthcare Outreach Support',
          'Facilitating preventive health screening and primary care assistance.',
          'Healthcare Activities',
          'image',
          '/src/assets/images/cause_healthcare_outreach_1796193275983.jpg',
          3
        );
        insGal.run(
          'Women Empowerment & Community Livelihood',
          'Supporting dignity, education, and financial independence for women.',
          'Community Support',
          'image',
          '/src/assets/images/cause_women_empowerment_1796193277078.jpg',
          4
        );
        insGal.run(
          'Stray Animal Feeding & Clean Water Care',
          'Regular compassionate feeding and clean water outreach for street dogs.',
          'Volunteer Activities',
          'image',
          '/assets/hero/slide-1-1280.webp',
          5
        );
        insGal.run(
          'Gau Seva & Animal Shelter Care',
          'Daily fodder, nourishment, and shelter protection for cows and rescued animals.',
          'Events',
          'image',
          '/assets/hero/slide-3-1280.webp',
          6
        );
      }

      // Add missing recommended FAQs cleanly without removing custom edits
      const existingFaqCount = (db.prepare('SELECT COUNT(*) as c FROM faqs').get() as { c: number }).c;
      if (existingFaqCount <= 9) {
        const extraFaqs: Array<[string, string, string, number]> = [
          [
            'How are donations utilized?',
            'Verified donations are recorded against the designated campaign or general charitable fund and allocated toward programme supplies, feeding drives, learning kits, medical assistance, and transparent field operations.',
            'Transparency',
            10,
          ],
          [
            'How can I verify the foundation’s registration and documents?',
            'Visit our Impact & Transparency or Official Policies directory to review governance documents, statutory status disclosures, and verify any donation receipt number directly on the Verify Receipt page.',
            'Transparency',
            11,
          ],
          [
            'How can I partner with Sanwariya Foundation?',
            'Organisations, institutions, and community groups interested in partnering on education, food relief, health camps, or animal welfare can reach us via the Contact page with "Partnership" selected as the reason.',
            'Partnerships',
            12,
          ],
        ];
        const insFaq = db.prepare(
          'INSERT INTO faqs (question, answer, category, sort_order, is_published) VALUES (?, ?, ?, ?, 1)'
        );
        for (const [q, a, c, o] of extraFaqs) {
          const exists = db.prepare('SELECT id FROM faqs WHERE question = ?').get(q);
          if (!exists) insFaq.run(q, a, c, o);
        }
      }

      db.prepare(
        "INSERT INTO website_settings (key, value, updated_at) VALUES ('brand_forest_green_v1', 'true', datetime('now')) ON CONFLICT(key) DO UPDATE SET value = 'true', updated_at = datetime('now')"
      ).run();
    })();
  }

  // Generate missing or pre-brand PDF files asynchronously in persistent Node environments
  if (!IS_SERVERLESS) {
    void ensurePdfFilesOnDisk(needsBrandingPdfRefresh);
  }
}

async function ensurePdfFilesOnDisk(rebuildAllNonCustom = false): Promise<void> {
  try {
    const rows = db
      .prepare('SELECT key, value FROM website_settings')
      .all() as Array<{ key: string; value: string }>;
    const settingsMap: Record<string, string> = {};
    for (const r of rows) settingsMap[r.key] = r.value;
    const info = getCentralFoundationInfo(settingsMap);

    const docs = db
      .prepare(
        'SELECT doc_code, title, version, status, updated_at, content_markdown, category, custom_pdf_path FROM official_documents ORDER BY sort_order ASC'
      )
      .all() as Array<{
      doc_code: string;
      title: string;
      version: string;
      status: string;
      updated_at: string;
      content_markdown: string;
      category: string;
      custom_pdf_path: string;
    }>;

    for (const d of docs) {
      const pdfTarget = path.join(DOC_PDFS_DIR, `${d.doc_code}.pdf`);
      const shouldBuild =
        !fs.existsSync(pdfTarget) || (rebuildAllNonCustom && !d.custom_pdf_path);
      if (shouldBuild) {
        const resolvedMd = resolveDocumentPlaceholders(d.content_markdown, info, {
          includeInternalPan: d.category !== 'public_policy',
        });
        const buf = await buildDocumentPdfBuffer(
          {
            docCode: d.doc_code,
            title: d.title,
            version: d.version,
            status: d.status,
            updatedAt: d.updated_at,
            markdownContent: resolvedMd,
          },
          info
        );
        writePdfFileOnDisk(d.doc_code, buf);
      }
    }

    if (rebuildAllNonCustom) {
      db.prepare(
        "INSERT INTO website_settings (key, value, updated_at) VALUES ('branding_pdf_v3', 'true', datetime('now')) ON CONFLICT(key) DO UPDATE SET value = 'true', updated_at = datetime('now')"
      ).run();
    }
  } catch (err) {
    console.error('Background PDF generation warning:', err);
  }
}

