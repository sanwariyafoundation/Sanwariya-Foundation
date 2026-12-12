import { db } from './db.ts';
import {
  getCentralFoundationInfo,
  getMissingFieldLabels,
  resolveDocumentPlaceholders,
} from './docsCatalog.ts';

export function getAllSettingsMap(): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM website_settings').all() as Array<{ key: string; value: string }>;
  const map: Record<string, string> = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return map;
}

export function getPublicSettings() {
  const s = getAllSettingsMap();
  return {
    org_name: s.org_name || 'Sanwariya Foundation',
    org_tagline: s.org_tagline || 'Together, We Can Make a Difference.',
    logo_url: s.logo_url || '',
    website_domain: s.website_domain || '',
    announcement_enabled: s.announcement_enabled !== 'false',
    announcement_text:
      s.announcement_text ||
      'Small Acts. Big Impact. Join Sanwariya Foundation in Creating a Better Tomorrow.',
    contact_email: s.contact_email || '',
    contact_phone: s.contact_phone || '',
    whatsapp_number: s.whatsapp_number || '',
    contact_hours: s.contact_hours || '',
    office_address: s.office_address || '',
    google_maps_embed_url: s.google_maps_embed_url || '',
    correspondence_address: s.correspondence_address || '',
    legal_structure: s.legal_structure || '',
    registration_number: s.registration_number || '',
    legal_registration_summary: s.legal_registration_summary || '',
    status_12a_12ab: s.status_12a_12ab || 'Not Verified / Pending Review',
    status_80g: s.status_80g || 'Not Verified / Pending Review',
    status_fcra: s.status_fcra || 'Not Registered / Foreign Contributions Not Enabled',
    grievance_contact: s.grievance_contact || '',
    authorised_signatory: s.authorised_signatory || '',
    tax_exemption_verified: s.tax_exemption_verified === 'true',
    tax_exemption_note: s.tax_exemption_note || '',
    trust_badges: safeParseJson<Array<{ key: string; label: string; referenceNote: string; verified: boolean }>>(
      s.trust_badges_json,
      []
    ),
    primary_color: s.primary_color || '#145C43',
    secondary_color: s.secondary_color || '#242B27',
    accent_color: s.accent_color || '#D6A84F',
    show_recent_donors_public: s.show_recent_donors_public !== 'false',
    show_testimonials_section: s.show_testimonials_section !== 'false',
    show_impact_section: s.show_impact_section !== 'false',
    about_summary: s.about_summary || '',
    about_extended: s.about_extended || '',
    mission_statement: s.mission_statement || '',
    vision_statement: s.vision_statement || '',
    values: safeParseJson(s.values_json, []),
    why_support: safeParseJson(s.why_support_json, []),
    social_links: safeParseJson(s.social_links_json, {}),
    seo_title: s.seo_title || 'Sanwariya Foundation | Together, We Can Make a Difference.',
    seo_description: s.seo_description || '',
    privacy_policy: s.privacy_policy || '',
    terms_conditions: s.terms_conditions || '',
    refund_policy: s.refund_policy || '',
  };
}

export function safeParseJson<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export interface CampaignRowWithProgress {
  id: number;
  slug: string;
  title: string;
  short_description: string;
  full_description: string;
  category_id: number | null;
  category_name: string | null;
  category_slug: string | null;
  image_url: string;
  goal_amount_paise: number;
  base_raised_paise: number;
  raised_amount_paise: number;
  remaining_amount_paise: number;
  progress_percent: number;
  verified_donor_count: number;
  status: string;
  is_featured: number;
  display_order: number;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  updated_at: string;
}

export function queryCampaigns(options: {
  publishedOnly?: boolean;
  featuredOnly?: boolean;
  categorySlug?: string;
  search?: string;
} = {}): CampaignRowWithProgress[] {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (options.publishedOnly) {
    conditions.push("c.status = 'published'");
  }
  if (options.featuredOnly) {
    conditions.push('c.is_featured = 1');
  }
  if (options.categorySlug && options.categorySlug !== 'all') {
    conditions.push('cat.slug = ?');
    params.push(options.categorySlug);
  }
  if (options.search && options.search.trim()) {
    conditions.push('(c.title LIKE ? OR c.short_description LIKE ?)');
    const q = `%${options.search.trim()}%`;
    params.push(q, q);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = db
    .prepare(
      `
      SELECT
        c.*,
        cat.name AS category_name,
        cat.slug AS category_slug,
        (COALESCE(c.base_raised_paise, 0) + COALESCE((
          SELECT SUM(d.amount_paise)
          FROM donations d
          WHERE d.campaign_id = c.id AND d.status = 'verified'
        ), 0)) AS raised_amount_paise,
        COALESCE((
          SELECT COUNT(DISTINCT d.donor_id)
          FROM donations d
          WHERE d.campaign_id = c.id AND d.status = 'verified'
        ), 0) AS verified_donor_count
      FROM campaigns c
      LEFT JOIN campaign_categories cat ON cat.id = c.category_id
      ${whereClause}
      ORDER BY c.is_featured DESC, c.display_order ASC, c.id DESC
    `
    )
    .all(...params) as Array<
    Omit<CampaignRowWithProgress, 'remaining_amount_paise' | 'progress_percent'>
  >;

  return rows.map((row) => {
    const remaining = Math.max(0, row.goal_amount_paise - row.raised_amount_paise);
    const pct =
      row.goal_amount_paise > 0
        ? Math.min(100, Math.round((row.raised_amount_paise / row.goal_amount_paise) * 1000) / 10)
        : 0;
    return {
      ...row,
      remaining_amount_paise: remaining,
      progress_percent: pct,
    };
  });
}

export function getPublishedCampaignBySlug(slug: string): CampaignRowWithProgress | null {
  const row = db
    .prepare(
      `
      SELECT
        c.*,
        cat.name AS category_name,
        cat.slug AS category_slug,
        (COALESCE(c.base_raised_paise, 0) + COALESCE((
          SELECT SUM(d.amount_paise)
          FROM donations d
          WHERE d.campaign_id = c.id AND d.status = 'verified'
        ), 0)) AS raised_amount_paise,
        COALESCE((
          SELECT COUNT(DISTINCT d.donor_id)
          FROM donations d
          WHERE d.campaign_id = c.id AND d.status = 'verified'
        ), 0) AS verified_donor_count
      FROM campaigns c
      LEFT JOIN campaign_categories cat ON cat.id = c.category_id
      WHERE c.slug = ? AND c.status = 'published'
    `
    )
    .get(slug) as Omit<CampaignRowWithProgress, 'remaining_amount_paise' | 'progress_percent'> | undefined;

  if (!row) return null;
  const remaining = Math.max(0, row.goal_amount_paise - row.raised_amount_paise);
  const pct =
    row.goal_amount_paise > 0
      ? Math.min(100, Math.round((row.raised_amount_paise / row.goal_amount_paise) * 1000) / 10)
      : 0;
  return {
    ...row,
    remaining_amount_paise: remaining,
    progress_percent: pct,
  };
}

export function logAudit(params: {
  adminUserId?: number | null;
  action: string;
  entityType?: string;
  entityId?: string | number;
  details?: Record<string, unknown>;
  ipAddress?: string;
}): void {
  db.prepare(
    `
    INSERT INTO audit_logs (admin_user_id, action, entity_type, entity_id, details_json, ip_address)
    VALUES (?, ?, ?, ?, ?, ?)
  `
  ).run(
    params.adminUserId ?? null,
    params.action,
    params.entityType ?? '',
    params.entityId !== undefined ? String(params.entityId) : '',
    JSON.stringify(params.details ?? {}),
    params.ipAddress ?? ''
  );
}

export interface OfficialDocumentRow {
  id: number;
  doc_code: string;
  slug: string;
  title: string;
  short_description: string;
  category: 'public_policy' | 'template' | 'email_template';
  content_markdown: string;
  version: string;
  status: string;
  requires_legal_review: number;
  public_download_allowed: number;
  required_setting_keys_json: string;
  custom_pdf_path: string;
  responsible_admin: string;
  revision_note: string;
  sort_order: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export function getLiveCollectionReportVariables(): Record<string, string> {
  const verified = db
    .prepare(
      "SELECT COUNT(*) as c, COALESCE(SUM(amount_paise), 0) as total FROM donations WHERE status = 'verified'"
    )
    .get() as { c: number; total: number };
  const pending = db
    .prepare("SELECT COUNT(*) as c FROM donations WHERE status = 'pending'")
    .get() as { c: number };
  const refunded = db
    .prepare(
      "SELECT COUNT(*) as c, COALESCE(SUM(amount_paise), 0) as total FROM donations WHERE status = 'refunded'"
    )
    .get() as { c: number; total: number };

  const fmtInr = (paise: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(paise / 100);

  const netPaise = Math.max(0, verified.total - refunded.total);
  const byCampaign = db
    .prepare(
      `
      SELECT COALESCE(c.title, 'General Charitable Fund') AS title,
             COUNT(CASE WHEN d.status = 'verified' THEN 1 END) AS verified_count,
             COALESCE(SUM(CASE WHEN d.status = 'verified' THEN d.amount_paise ELSE 0 END), 0) AS verified_paise
      FROM campaigns c
      LEFT JOIN donations d ON d.campaign_id = c.id
      GROUP BY c.id
      ORDER BY verified_paise DESC, c.id ASC
    `
    )
    .all() as Array<{ title: string; verified_count: number; verified_paise: number }>;

  const tableLines = [
    '| Campaign / Fund | Verified Count | Total Verified Amount |',
    '|---|---|---|',
    ...byCampaign.map(
      (r) => `| ${r.title} | ${r.verified_count} | ${fmtInr(r.verified_paise)} |`
    ),
  ];

  return {
    '{{REPORT_GENERATED_AT}}': new Date().toISOString().slice(0, 10),
    '{{LIVE_TOTAL_VERIFIED_INR}}': fmtInr(verified.total),
    '{{LIVE_VERIFIED_COUNT}}': String(verified.c),
    '{{LIVE_PENDING_COUNT}}': String(pending.c),
    '{{LIVE_REFUNDED_INR}}': fmtInr(refunded.total),
    '{{LIVE_REFUNDED_COUNT}}': String(refunded.c),
    '{{LIVE_NET_COLLECTION_INR}}': fmtInr(netPaise),
    '{{LIVE_CAMPAIGN_TABLE}}': tableLines.join('\n'),
  };
}

export function queryPublicPoliciesList() {
  const settingsMap = getAllSettingsMap();
  const info = getCentralFoundationInfo(settingsMap);

  const rows = db
    .prepare(
      `
      SELECT * FROM official_documents
      WHERE (category = 'public_policy' OR public_download_allowed = 1)
        AND status != 'archived'
      ORDER BY sort_order ASC, id ASC
    `
    )
    .all() as OfficialDocumentRow[];

  return rows.map((row) => {
    const reqKeys = safeParseJson<string[]>(row.required_setting_keys_json, []);
    const missingFields = getMissingFieldLabels(info, reqKeys);
    const resolvedMarkdown = resolveDocumentPlaceholders(row.content_markdown, info, {
      includeInternalPan: false,
    });
    return {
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
    };
  });
}

