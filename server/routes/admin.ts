import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { db } from '../db.ts';
import { dispatchMetaDonateForDonation, getMetaCapiEnvStatus } from '../metaCapi.ts';
import { UPLOADS_DIR } from '../paths.ts';
import { getAllSettingsMap, getPublicSettings, logAudit, queryCampaigns } from '../queries.ts';
import {
  generateSessionToken,
  getClientIp,
  hashPassword,
  hashToken,
  isValidEmail,
  rateLimit,
  safeCompareHex,
  sanitizeUrl,
  slugify,
  verifyPassword,
} from '../security.ts';
import { markBehaviourVerified } from '../analyticsService.ts';
import { registerIntelligenceAdminRoutes } from './adminAnalytics.ts';
import { registerDocsAdminRoutes } from './docsAdmin.ts';

export const adminRouter = express.Router();

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, UPLOADS_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
      cb(null, safeName);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Only JPG, PNG, and WebP images up to 5 MB are allowed.'));
      return;
    }
    cb(null, true);
  },
});

interface AuthenticatedAdmin {
  id: number;
  email: string;
  fullName: string;
  roleName: string;
  roleLabel: string;
  permissions: string[];
}

interface AdminRequest extends express.Request {
  adminUser?: AuthenticatedAdmin;
  sessionTokenHash?: string;
}

function getBearerToken(req: express.Request): string {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

function resolveSession(token: string): AuthenticatedAdmin | null {
  if (!token) return null;
  const tokenHash = hashToken(token);
  const row = db
    .prepare(
      `
      SELECT
        u.id, u.email, u.full_name, u.is_active,
        r.name AS role_name, r.label AS role_label, r.permissions_json,
        s.expires_at
      FROM admin_sessions s
      JOIN admin_users u ON u.id = s.user_id
      JOIN roles r ON r.id = u.role_id
      WHERE s.token_hash = ? AND s.expires_at > datetime('now')
    `
    )
    .get(tokenHash) as
    | {
        id: number;
        email: string;
        full_name: string;
        is_active: number;
        role_name: string;
        role_label: string;
        permissions_json: string;
      }
    | undefined;

  if (!row || row.is_active !== 1) return null;
  let permissions: string[] = [];
  try {
    permissions = JSON.parse(row.permissions_json) as string[];
  } catch {
    permissions = [];
  }
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    roleName: row.role_name,
    roleLabel: row.role_label,
    permissions,
  };
}

function requireAdmin(req: AdminRequest, res: express.Response, next: express.NextFunction): void {
  const token = getBearerToken(req);
  const admin = resolveSession(token);
  if (!admin) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  req.adminUser = admin;
  req.sessionTokenHash = hashToken(token);
  next();
}

function requirePermission(perm: string) {
  return (req: AdminRequest, res: express.Response, next: express.NextFunction): void => {
    const user = req.adminUser;
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (user.permissions.includes('*') || user.permissions.includes(perm)) {
      next();
      return;
    }
    res.status(403).json({ error: 'Insufficient permissions for this action.' });
  };
}

function createSessionForUser(userId: number, req: express.Request): string {
  const { rawToken, tokenHash } = generateSessionToken();
  const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
  db.prepare(
    `
    INSERT INTO admin_sessions (user_id, token_hash, ip_address, user_agent, expires_at)
    VALUES (?, ?, ?, ?, ?)
  `
  ).run(userId, tokenHash, getClientIp(req), String(req.headers['user-agent'] || '').slice(0, 250), expiresAt);
  db.prepare("UPDATE admin_users SET last_login_at = datetime('now') WHERE id = ?").run(userId);
  return rawToken;
}

function csvEscape(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// Auth Status
adminRouter.get('/auth/status', (req: AdminRequest, res) => {
  const userCount = (db.prepare('SELECT COUNT(*) as c FROM admin_users').get() as { c: number }).c;
  const envPasscodeActive = Boolean((process.env.ADMIN_PASSCODE || '').trim());
  const needsSetup = userCount === 0 && !envPasscodeActive;
  const token = getBearerToken(req);
  const currentUser = resolveSession(token);
  res.json({
    needsSetup,
    envPasscodeActive,
    authenticated: Boolean(currentUser),
    user: currentUser,
  });
});

// First-Run Setup (locked once any user exists or ADMIN_PASSCODE env is set)
adminRouter.post('/auth/setup', rateLimit('admin_setup', 10, 15 * 60 * 1000), (req, res) => {
  const envPasscodeActive = Boolean((process.env.ADMIN_PASSCODE || '').trim());
  const userCount = (db.prepare('SELECT COUNT(*) as c FROM admin_users').get() as { c: number }).c;

  if (envPasscodeActive || userCount > 0) {
    res.status(403).json({ error: 'Initial administrator account has already been configured.' });
    return;
  }

  const fullName = String(req.body?.fullName || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (fullName.length < 2 || fullName.length > 100) {
    res.status(400).json({ error: 'Please enter a valid administrator full name.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid administrator email address.' });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
    return;
  }

  const superRole = db.prepare("SELECT id FROM roles WHERE name = 'super_admin'").get() as { id: number } | undefined;
  if (!superRole) {
    res.status(500).json({ error: 'Role definitions unavailable.' });
    return;
  }

  const passwordHash = hashPassword(password);
  const info = db
    .prepare(
      `
      INSERT INTO admin_users (email, full_name, password_hash, role_id, is_active)
      VALUES (?, ?, ?, ?, 1)
    `
    )
    .run(email, fullName, passwordHash, superRole.id);

  const userId = Number(info.lastInsertRowid);
  const token = createSessionForUser(userId, req);

  logAudit({
    adminUserId: userId,
    action: 'admin_initial_setup',
    entityType: 'admin_users',
    entityId: userId,
    details: { email },
    ipAddress: getClientIp(req),
  });

  const user = resolveSession(token);
  res.status(201).json({ token, user });
});

// Admin Login
adminRouter.post('/auth/login', rateLimit('admin_login', 12, 15 * 60 * 1000), (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();

  if (!password) {
    res.status(400).json({ error: 'Password or passcode is required.' });
    return;
  }

  // If ADMIN_PASSCODE env override is active and matches
  if (envPasscode && safeCompareHex(password, envPasscode)) {
    let adminRow = db.prepare('SELECT id FROM admin_users ORDER BY id ASC LIMIT 1').get() as
      | { id: number }
      | undefined;

    if (!adminRow) {
      const superRole = db.prepare("SELECT id FROM roles WHERE name = 'super_admin'").get() as { id: number };
      const bootstrapEmail = isValidEmail(email) ? email : 'admin@sanwariyafoundation.local';
      const info = db
        .prepare(
          'INSERT INTO admin_users (email, full_name, password_hash, role_id, is_active) VALUES (?, ?, ?, ?, 1)'
        )
        .run(bootstrapEmail, 'Foundation Administrator', hashPassword(crypto.randomBytes(16).toString('hex')), superRole.id);
      adminRow = { id: Number(info.lastInsertRowid) };
    }

    const token = createSessionForUser(adminRow.id, req);
    logAudit({
      adminUserId: adminRow.id,
      action: 'admin_login_env_passcode',
      entityType: 'admin_sessions',
      ipAddress: getClientIp(req),
    });
    res.json({ token, user: resolveSession(token) });
    return;
  }

  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please provide your administrator email and password.' });
    return;
  }

  const userRow = db
    .prepare('SELECT id, password_hash, is_active FROM admin_users WHERE email = ?')
    .get(email) as { id: number; password_hash: string; is_active: number } | undefined;

  if (!userRow || userRow.is_active !== 1 || !verifyPassword(password, userRow.password_hash)) {
    logAudit({
      adminUserId: userRow?.id ?? null,
      action: 'admin_login_failed',
      entityType: 'admin_users',
      details: { email },
      ipAddress: getClientIp(req),
    });
    res.status(401).json({ error: 'Invalid credentials.' });
    return;
  }

  const token = createSessionForUser(userRow.id, req);
  logAudit({
    adminUserId: userRow.id,
    action: 'admin_login_success',
    entityType: 'admin_sessions',
    ipAddress: getClientIp(req),
  });

  res.json({ token, user: resolveSession(token) });
});

adminRouter.post('/auth/logout', requireAdmin, (req: AdminRequest, res) => {
  if (req.sessionTokenHash) {
    db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(req.sessionTokenHash);
  }
  logAudit({
    adminUserId: req.adminUser?.id ?? null,
    action: 'admin_logout',
    entityType: 'admin_sessions',
    ipAddress: getClientIp(req),
  });
  res.json({ ok: true });
});

adminRouter.post('/auth/change-password', requireAdmin, (req: AdminRequest, res) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  if (newPassword.length < 8 || newPassword.length > 128) {
    res.status(400).json({ error: 'New password must be 8–128 characters.' });
    return;
  }
  const userRow = db.prepare('SELECT id, password_hash FROM admin_users WHERE id = ?').get(req.adminUser!.id) as
    | { id: number; password_hash: string }
    | undefined;
  if (!userRow || !verifyPassword(currentPassword, userRow.password_hash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }
  db.prepare("UPDATE admin_users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
    hashPassword(newPassword),
    userRow.id
  );
  logAudit({
    adminUserId: req.adminUser!.id,
    action: 'admin_password_changed',
    entityType: 'admin_users',
    entityId: userRow.id,
    ipAddress: getClientIp(req),
  });
  res.json({ ok: true });
});

// Dashboard Overview
adminRouter.get('/dashboard', requireAdmin, (req: AdminRequest, res) => {
  const startDate = typeof req.query.startDate === 'string' && req.query.startDate ? req.query.startDate : null;
  const endDate = typeof req.query.endDate === 'string' && req.query.endDate ? req.query.endDate : null;

  const dateFilters: string[] = [];
  const params: unknown[] = [];
  if (startDate) {
    dateFilters.push('date(created_at) >= date(?)');
    params.push(startDate);
  }
  if (endDate) {
    dateFilters.push('date(created_at) <= date(?)');
    params.push(endDate);
  }
  const whereDate = dateFilters.length > 0 ? `AND ${dateFilters.join(' AND ')}` : '';

  const verifiedAgg = db
    .prepare(
      `SELECT COUNT(*) as count, COALESCE(SUM(amount_paise), 0) as total_paise FROM donations WHERE status = 'verified' ${whereDate}`
    )
    .get(...params) as { count: number; total_paise: number };

  const pendingAgg = db
    .prepare(
      `SELECT COUNT(*) as count, COALESCE(SUM(amount_paise), 0) as total_paise FROM donations WHERE status = 'pending' ${whereDate}`
    )
    .get(...params) as { count: number; total_paise: number };

  const failedAgg = db
    .prepare(
      `SELECT COUNT(*) as count FROM donations WHERE status = 'failed' ${whereDate}`
    )
    .get(...params) as { count: number };

  const activeCampaigns = (
    db.prepare("SELECT COUNT(*) as c FROM campaigns WHERE status = 'published'").get() as { c: number }
  ).c;
  const totalDonors = (db.prepare('SELECT COUNT(*) as c FROM donors').get() as { c: number }).c;
  const unreadMessages = (
    db.prepare("SELECT COUNT(*) as c FROM contact_messages WHERE status = 'unread'").get() as { c: number }
  ).c;
  const pendingVolunteers = (
    db.prepare("SELECT COUNT(*) as c FROM volunteers WHERE status = 'new'").get() as { c: number }
  ).c;

  const recentDonations = db
    .prepare(
      `
      SELECT d.id, d.receipt_number, d.amount_paise, d.status, d.is_anonymous, d.donor_display_name, d.created_at, d.verified_at,
             c.title AS campaign_title
      FROM donations d
      LEFT JOIN campaigns c ON c.id = d.campaign_id
      ORDER BY d.id DESC
      LIMIT 10
    `
    )
    .all();

  const campaignPerformance = queryCampaigns({ publishedOnly: false });

  const dailyTrends = db
    .prepare(
      `
      SELECT date(COALESCE(verified_at, created_at)) as day,
             COUNT(*) as count,
             SUM(amount_paise) as total_paise
      FROM donations
      WHERE status = 'verified' ${whereDate}
      GROUP BY day
      ORDER BY day DESC
      LIMIT 14
    `
    )
    .all();

  const recentAudit = db
    .prepare(
      `
      SELECT a.*, u.full_name AS admin_name
      FROM audit_logs a
      LEFT JOIN admin_users u ON u.id = a.admin_user_id
      ORDER BY a.id DESC
      LIMIT 12
    `
    )
    .all();

  res.json({
    metrics: {
      totalVerifiedPaise: verifiedAgg.total_paise,
      successfulTransactions: verifiedAgg.count,
      pendingDonations: pendingAgg.count,
      pendingAmountPaise: pendingAgg.total_paise,
      failedTransactions: failedAgg.count,
      activeCampaigns,
      totalDonors,
      unreadMessages,
      pendingVolunteers,
    },
    recentDonations,
    campaignPerformance,
    dailyTrends,
    recentAudit,
  });
});

// Donations Management
adminRouter.get('/donations', requireAdmin, (req: AdminRequest, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const campaignId = req.query.campaignId ? Number(req.query.campaignId) : null;
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : '';
  const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : '';

  const conds: string[] = [];
  const params: unknown[] = [];

  if (status && status !== 'all') {
    conds.push('d.status = ?');
    params.push(status);
  }
  if (campaignId) {
    conds.push('d.campaign_id = ?');
    params.push(campaignId);
  }
  if (search) {
    conds.push('(d.receipt_number LIKE ? OR d.donor_display_name LIKE ? OR dn.email LIKE ? OR d.gateway_payment_id LIKE ? OR d.utr_number LIKE ?)');
    const q = `%${search}%`;
    params.push(q, q, q, q, q);
  }
  if (startDate) {
    conds.push('date(d.created_at) >= date(?)');
    params.push(startDate);
  }
  if (endDate) {
    conds.push('date(d.created_at) <= date(?)');
    params.push(endDate);
  }

  const where = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `
      SELECT d.*, dn.email AS donor_email, dn.phone AS donor_phone,
             c.title AS campaign_title,
             (SELECT verified_via FROM payment_transactions pt WHERE pt.donation_id = d.id ORDER BY pt.id DESC LIMIT 1) AS verified_via,
             (SELECT method FROM payment_transactions pt WHERE pt.donation_id = d.id ORDER BY pt.id DESC LIMIT 1) AS payment_method
      FROM donations d
      JOIN donors dn ON dn.id = d.donor_id
      LEFT JOIN campaigns c ON c.id = d.campaign_id
      ${where}
      ORDER BY d.id DESC
      LIMIT 200
    `
    )
    .all(...params);

  res.json({ donations: rows });
});

adminRouter.get('/donations/export.csv', requireAdmin, (_req: AdminRequest, res) => {
  const rows = db
    .prepare(
      `
      SELECT d.receipt_number, d.created_at, d.verified_at, d.status, d.amount_paise, d.currency,
             d.donor_display_name, dn.email, dn.phone, d.is_anonymous,
             COALESCE(c.title, 'General Fund') AS campaign_title,
             d.payment_gateway, d.gateway_order_id, d.gateway_payment_id
      FROM donations d
      JOIN donors dn ON dn.id = d.donor_id
      LEFT JOIN campaigns c ON c.id = d.campaign_id
      ORDER BY d.id DESC
    `
    )
    .all() as Array<Record<string, unknown>>;

  const headers = [
    'Receipt Number',
    'Created At',
    'Verified At',
    'Status',
    'Amount (INR)',
    'Donor Name',
    'Email',
    'Phone',
    'Anonymous Public',
    'Campaign',
    'Gateway',
    'Order Ref',
    'Payment Ref',
  ];

  const lines = [headers.join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.receipt_number,
        r.created_at,
        r.verified_at || '',
        r.status,
        (Number(r.amount_paise) / 100).toFixed(2),
        r.donor_display_name,
        r.email,
        r.phone,
        r.is_anonymous ? 'Yes' : 'No',
        r.campaign_title,
        r.payment_gateway,
        r.gateway_order_id || '',
        r.gateway_payment_id || '',
      ]
        .map(csvEscape)
        .join(',')
    );
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="sanwariya-donations-report.csv"');
  res.send(lines.join('\n'));
});

// Controlled reconciliation only (requires explicit bank/gateway reference & audit note)
adminRouter.post('/donations/:id/reconcile', requireAdmin, requirePermission('*'), async (req: AdminRequest, res) => {
  const donationId = Number(req.params.id);
  const gatewayPaymentId = String(req.body?.gatewayPaymentId || '').trim();
  const auditNote = String(req.body?.auditNote || '').trim();

  if (!gatewayPaymentId || gatewayPaymentId.length < 5) {
    res.status(400).json({ error: 'A verified gateway or bank reference ID is required for reconciliation.' });
    return;
  }
  if (auditNote.length < 10) {
    res.status(400).json({ error: 'An explicit reconciliation audit explanation (10+ chars) is required.' });
    return;
  }

  const donation = db
    .prepare(
      `
      SELECT d.*, c.title AS campaign_title, dn.address AS donor_address
      FROM donations d
      LEFT JOIN campaigns c ON c.id = d.campaign_id
      LEFT JOIN donors dn ON dn.id = d.donor_id
      WHERE d.id = ?
    `
    )
    .get(donationId) as
    | {
        id: number;
        status: string;
        payment_state?: string;
        amount_paise: number;
        currency: string;
        receipt_number: string;
        donor_display_name: string;
        donor_address?: string;
        is_anonymous: number;
        campaign_title?: string | null;
        gateway_order_id?: string | null;
      }
    | undefined;
  if (!donation) {
    res.status(404).json({ error: 'Donation not found.' });
    return;
  }
  if (donation.status === 'verified') {
    res.status(400).json({ error: 'Donation is already verified.' });
    return;
  }

  const duplicateRef = db
    .prepare('SELECT id FROM donations WHERE (gateway_payment_id = ? OR utr_number = ?) AND id != ?')
    .get(gatewayPaymentId, gatewayPaymentId, donationId) as { id: number } | undefined;
  if (duplicateRef) {
    res.status(409).json({
      error: 'This gateway or bank UTR reference is already linked to another donation record.',
    });
    return;
  }

  const settings = getPublicSettings();
  const ref80g = settings.tax_exemption_verified ? `80G-${donation.receipt_number}` : '';

  const updated = db.transaction(() => {
    const upd = db
      .prepare(
        "UPDATE donations SET status = 'verified', payment_state = 'SUCCESS', receipt_generated = 1, receipt_80g_ref = ?, gateway_payment_id = ?, verified_at = datetime('now'), updated_at = datetime('now') WHERE id = ? AND status != 'verified'"
      )
      .run(ref80g, gatewayPaymentId, donationId);

    if (upd.changes === 0) {
      return false;
    }

    db.prepare(
      `
      INSERT INTO payment_transactions (donation_id, gateway_payment_id, method, amount_paise, status, verified_via, raw_payload_json)
      VALUES (?, ?, 'Bank / UPI Reconciliation', ?, 'captured', 'admin_reconciliation', ?)
    `
    ).run(donationId, gatewayPaymentId, donation.amount_paise, JSON.stringify({ auditNote, by: req.adminUser!.email }));

    const snapshot = {
      orgName: settings.org_name,
      receiptNumber: donation.receipt_number,
      receipt80gRef: ref80g,
      donationDate: new Date().toISOString(),
      donorName: donation.donor_display_name,
      donorAddress: donation.donor_address || '',
      isAnonymous: Boolean(donation.is_anonymous),
      amountPaise: donation.amount_paise,
      currency: donation.currency || 'INR',
      campaignTitle: donation.campaign_title || 'General Charitable Fund',
      transactionRef: gatewayPaymentId,
      orderRef: donation.gateway_order_id || '',
      paymentMethod: 'UPI / Bank Transfer (Verified)',
      verificationStatus: 'Verified',
      taxExemptionVerified: settings.tax_exemption_verified,
      taxExemptionNote: settings.tax_exemption_note,
      legalRegistrationSummary: settings.legal_registration_summary,
    };

    db.prepare(
      `
      INSERT OR IGNORE INTO donation_receipts (donation_id, receipt_number, snapshot_json)
      VALUES (?, ?, ?)
    `
    ).run(donationId, donation.receipt_number, JSON.stringify(snapshot));

    db.prepare(
      `
      INSERT INTO payment_audit_logs (donation_id, receipt_number, from_state, to_state, actor, reason, gateway_ref, metadata_json)
      VALUES (?, ?, ?, 'SUCCESS', ?, ?, ?, ?)
    `
    ).run(
      donationId,
      donation.receipt_number,
      donation.payment_state || 'PENDING',
      `admin:${req.adminUser!.email}`,
      auditNote,
      gatewayPaymentId,
      JSON.stringify({ adminUserId: req.adminUser!.id })
    );

    return true;
  })();

  if (!updated) {
    res.status(400).json({ error: 'Donation is already verified.' });
    return;
  }

  markBehaviourVerified(donation.receipt_number);
  const capiResult = await dispatchMetaDonateForDonation(donationId);

  logAudit({
    adminUserId: req.adminUser!.id,
    action: 'donation_reconciled',
    entityType: 'donations',
    entityId: donationId,
    details: { gatewayPaymentId, auditNote, metaCapiStatus: capiResult.status },
    ipAddress: getClientIp(req),
  });

  res.json({
    ok: true,
    metaDonateEventId: capiResult.eventId || null,
    metaCapiStatus: capiResult.status,
  });
});

// Donors CRM
adminRouter.get('/donors', requireAdmin, (_req: AdminRequest, res) => {
  const donors = db
    .prepare(
      `
      SELECT dn.*,
             COALESCE((SELECT SUM(d.amount_paise) FROM donations d WHERE d.donor_id = dn.id AND d.status = 'verified'), 0) AS lifetime_paise,
             COALESCE((SELECT COUNT(*) FROM donations d WHERE d.donor_id = dn.id AND d.status = 'verified'), 0) AS verified_count,
             (SELECT MAX(d.verified_at) FROM donations d WHERE d.donor_id = dn.id AND d.status = 'verified') AS latest_donation_at
      FROM donors dn
      ORDER BY lifetime_paise DESC, dn.id DESC
    `
    )
    .all();
  res.json({ donors });
});

adminRouter.get('/donors/:id', requireAdmin, (req: AdminRequest, res) => {
  const donorId = Number(req.params.id);
  const donor = db.prepare('SELECT * FROM donors WHERE id = ?').get(donorId);
  if (!donor) {
    res.status(404).json({ error: 'Donor not found.' });
    return;
  }
  const history = db
    .prepare(
      `
      SELECT d.*, c.title AS campaign_title
      FROM donations d
      LEFT JOIN campaigns c ON c.id = d.campaign_id
      WHERE d.donor_id = ?
      ORDER BY d.id DESC
    `
    )
    .all(donorId);
  res.json({ donor, history });
});

// Campaigns CRUD
adminRouter.get('/campaigns', requireAdmin, (_req: AdminRequest, res) => {
  const campaigns = queryCampaigns({ publishedOnly: false });
  const categories = db.prepare('SELECT * FROM campaign_categories ORDER BY name ASC').all();
  res.json({ campaigns, categories });
});

adminRouter.post('/campaigns', requireAdmin, requirePermission('campaigns'), (req: AdminRequest, res) => {
  const title = String(req.body?.title || '').trim();
  const shortDescription = String(req.body?.shortDescription || '').trim();
  const fullDescription = String(req.body?.fullDescription || '').trim();
  const categoryId = req.body?.categoryId ? Number(req.body.categoryId) : null;
  const imageUrl = sanitizeUrl(String(req.body?.imageUrl || ''));
  const goalRupees = Number(req.body?.goalRupees);
  const baseRaisedRupees = Math.max(0, Number(req.body?.baseRaisedRupees || 0));
  const status = String(req.body?.status || 'draft');
  const isFeatured = req.body?.isFeatured ? 1 : 0;
  const displayOrder = Number(req.body?.displayOrder || 0);
  const startDate = req.body?.startDate ? String(req.body.startDate) : null;
  const endDate = req.body?.endDate ? String(req.body.endDate) : null;

  if (title.length < 3 || shortDescription.length < 10) {
    res.status(400).json({ error: 'Title and description are required.' });
    return;
  }
  if (!Number.isFinite(goalRupees) || goalRupees < 100) {
    res.status(400).json({ error: 'Goal amount must be at least ₹100.' });
    return;
  }
  if (!Number.isFinite(baseRaisedRupees) || baseRaisedRupees < 0) {
    res.status(400).json({ error: 'Initial raised amount cannot be negative.' });
    return;
  }
  if (!['draft', 'published', 'paused', 'archived', 'completed'].includes(status)) {
    res.status(400).json({ error: 'Invalid campaign status.' });
    return;
  }

  let slug = slugify(String(req.body?.slug || title));
  if (!slug) slug = `campaign-${Date.now()}`;
  const slugConflict = db.prepare('SELECT id FROM campaigns WHERE slug = ?').get(slug);
  if (slugConflict) {
    slug = `${slug}-${Date.now().toString().slice(-4)}`;
  }

  const info = db
    .prepare(
      `
      INSERT INTO campaigns (
        slug, title, short_description, full_description, category_id,
        image_url, goal_amount_paise, base_raised_paise, status, is_featured, display_order, start_date, end_date
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      slug,
      title,
      shortDescription,
      fullDescription || shortDescription,
      categoryId,
      imageUrl,
      Math.round(goalRupees * 100),
      Math.round(baseRaisedRupees * 100),
      status,
      isFeatured,
      displayOrder,
      startDate,
      endDate
    );

  logAudit({
    adminUserId: req.adminUser!.id,
    action: 'campaign_created',
    entityType: 'campaigns',
    entityId: Number(info.lastInsertRowid),
    details: { title, status },
    ipAddress: getClientIp(req),
  });

  res.status(201).json({ ok: true, id: info.lastInsertRowid, slug });
});

adminRouter.put('/campaigns/:id', requireAdmin, requirePermission('campaigns'), (req: AdminRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM campaigns WHERE id = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: 'Campaign not found.' });
    return;
  }

  const title = String(req.body?.title || '').trim();
  const shortDescription = String(req.body?.shortDescription || '').trim();
  const fullDescription = String(req.body?.fullDescription || '').trim();
  const categoryId = req.body?.categoryId ? Number(req.body.categoryId) : null;
  const imageUrl = sanitizeUrl(String(req.body?.imageUrl || ''));
  const goalRupees = Number(req.body?.goalRupees);
  const hasBaseRaised = req.body?.baseRaisedRupees !== undefined;
  const baseRaisedRupees = hasBaseRaised ? Math.max(0, Number(req.body.baseRaisedRupees || 0)) : null;
  const status = String(req.body?.status || 'draft');
  const isFeatured = req.body?.isFeatured ? 1 : 0;
  const displayOrder = Number(req.body?.displayOrder || 0);
  const startDate = req.body?.startDate ? String(req.body.startDate) : null;
  const endDate = req.body?.endDate ? String(req.body.endDate) : null;

  if (title.length < 3 || !Number.isFinite(goalRupees) || goalRupees < 100) {
    res.status(400).json({ error: 'Valid title and goal amount are required.' });
    return;
  }

  db.prepare(
    `
    UPDATE campaigns
    SET title = ?, short_description = ?, full_description = ?, category_id = ?,
        image_url = ?, goal_amount_paise = ?,
        base_raised_paise = COALESCE(?, base_raised_paise),
        status = ?, is_featured = ?,
        display_order = ?, start_date = ?, end_date = ?, updated_at = datetime('now')
    WHERE id = ?
  `
  ).run(
    title,
    shortDescription,
    fullDescription,
    categoryId,
    imageUrl,
    Math.round(goalRupees * 100),
    baseRaisedRupees !== null && Number.isFinite(baseRaisedRupees)
      ? Math.round(baseRaisedRupees * 100)
      : null,
    status,
    isFeatured,
    displayOrder,
    startDate,
    endDate,
    id
  );

  logAudit({
    adminUserId: req.adminUser!.id,
    action: 'campaign_updated',
    entityType: 'campaigns',
    entityId: id,
    details: { title, status },
    ipAddress: getClientIp(req),
  });

  res.json({ ok: true });
});

adminRouter.delete('/campaigns/:id', requireAdmin, requirePermission('campaigns'), (req: AdminRequest, res) => {
  const id = Number(req.params.id);
  const hasDonations = (
    db.prepare('SELECT COUNT(*) as c FROM donations WHERE campaign_id = ?').get(id) as { c: number }
  ).c;
  if (hasDonations > 0) {
    // Archive instead of deleting when financial records exist
    db.prepare("UPDATE campaigns SET status = 'archived', is_featured = 0, updated_at = datetime('now') WHERE id = ?").run(id);
    logAudit({
      adminUserId: req.adminUser!.id,
      action: 'campaign_archived',
      entityType: 'campaigns',
      entityId: id,
      details: { reason: 'Preserved financial donation history' },
      ipAddress: getClientIp(req),
    });
    res.json({ ok: true, archived: true });
    return;
  }
  db.prepare('DELETE FROM campaigns WHERE id = ?').run(id);
  logAudit({
    adminUserId: req.adminUser!.id,
    action: 'campaign_deleted',
    entityType: 'campaigns',
    entityId: id,
    ipAddress: getClientIp(req),
  });
  res.json({ ok: true });
});

// Secure Image Upload
adminRouter.post('/upload', requireAdmin, (req: AdminRequest, res) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message || 'Upload failed.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'No image file provided.' });
      return;
    }
    const resolved = path.resolve(req.file.path);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      fs.unlinkSync(resolved);
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }
    const publicPath = `/uploads/${req.file.filename}`;
    logAudit({
      adminUserId: req.adminUser!.id,
      action: 'media_uploaded',
      entityType: 'uploads',
      details: { filename: req.file.filename, size: req.file.size },
      ipAddress: getClientIp(req),
    });
    res.status(201).json({ url: publicPath });
  });
});

// Gallery CRUD
adminRouter.get('/gallery', requireAdmin, (_req, res) => {
  res.json({ items: db.prepare('SELECT * FROM gallery_items ORDER BY sort_order ASC, id DESC').all() });
});

adminRouter.post('/gallery', requireAdmin, requirePermission('gallery'), (req: AdminRequest, res) => {
  const title = String(req.body?.title || '').trim();
  const description = String(req.body?.description || '').trim();
  const category = String(req.body?.category || 'General').trim();
  const mediaType = req.body?.mediaType === 'video' ? 'video' : 'image';
  const mediaUrl = sanitizeUrl(String(req.body?.mediaUrl || ''));
  const sortOrder = Number(req.body?.sortOrder || 0);
  const isPublished = req.body?.isPublished !== false ? 1 : 0;

  if (!title || !mediaUrl) {
    res.status(400).json({ error: 'Title and valid media URL are required.' });
    return;
  }

  const info = db
    .prepare(
      'INSERT INTO gallery_items (title, description, category, media_type, media_url, sort_order, is_published) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run(title, description, category, mediaType, mediaUrl, sortOrder, isPublished);

  logAudit({
    adminUserId: req.adminUser!.id,
    action: 'gallery_item_created',
    entityType: 'gallery_items',
    entityId: Number(info.lastInsertRowid),
    ipAddress: getClientIp(req),
  });
  res.status(201).json({ ok: true, id: info.lastInsertRowid });
});

adminRouter.put('/gallery/:id', requireAdmin, requirePermission('gallery'), (req: AdminRequest, res) => {
  const id = Number(req.params.id);
  const title = String(req.body?.title || '').trim();
  const description = String(req.body?.description || '').trim();
  const category = String(req.body?.category || 'General').trim();
  const mediaUrl = sanitizeUrl(String(req.body?.mediaUrl || ''));
  const sortOrder = Number(req.body?.sortOrder || 0);
  const isPublished = req.body?.isPublished ? 1 : 0;

  db.prepare(
    'UPDATE gallery_items SET title = ?, description = ?, category = ?, media_url = ?, sort_order = ?, is_published = ? WHERE id = ?'
  ).run(title, description, category, mediaUrl, sortOrder, isPublished, id);

  res.json({ ok: true });
});

adminRouter.delete('/gallery/:id', requireAdmin, requirePermission('gallery'), (req: AdminRequest, res) => {
  db.prepare('DELETE FROM gallery_items WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Hero Slides CRUD
adminRouter.get('/hero-slides', requireAdmin, (_req, res) => {
  res.json({ slides: db.prepare('SELECT * FROM hero_slides ORDER BY sort_order ASC, id ASC').all() });
});

adminRouter.post('/hero-slides', requireAdmin, requirePermission('content'), (req: AdminRequest, res) => {
  const heading = String(req.body?.heading || '').trim();
  const description = String(req.body?.description || '').trim();
  const imageUrl = sanitizeUrl(String(req.body?.imageUrl || ''));
  const primaryLabel = String(req.body?.primaryCtaLabel || 'Donate Now').trim();
  const primaryUrl = sanitizeUrl(String(req.body?.primaryCtaUrl || '/donate')) || '/donate';
  const secondaryLabel = String(req.body?.secondaryCtaLabel || 'Explore Our Work').trim();
  const secondaryUrl = sanitizeUrl(String(req.body?.secondaryCtaUrl || '/our-work')) || '/our-work';
  const textAlign = ['left', 'center'].includes(req.body?.textAlign) ? req.body.textAlign : 'left';
  const sortOrder = Number(req.body?.sortOrder || 0);
  const isActive = req.body?.isActive !== false ? 1 : 0;

  if (!heading || !imageUrl) {
    res.status(400).json({ error: 'Heading and image URL are required.' });
    return;
  }

  const info = db
    .prepare(
      `
      INSERT INTO hero_slides (heading, description, image_url, primary_cta_label, primary_cta_url, secondary_cta_label, secondary_cta_url, text_align, sort_order, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(heading, description, imageUrl, primaryLabel, primaryUrl, secondaryLabel, secondaryUrl, textAlign, sortOrder, isActive);

  res.status(201).json({ ok: true, id: info.lastInsertRowid });
});

adminRouter.put('/hero-slides/reorder', requireAdmin, requirePermission('content'), (req: AdminRequest, res) => {
  const orderedIds = Array.isArray(req.body?.orderedIds)
    ? (req.body.orderedIds as unknown[]).map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0)
    : [];
  if (orderedIds.length === 0) {
    res.status(400).json({ error: 'Ordered slide IDs are required.' });
    return;
  }

  const updateOrder = db.prepare('UPDATE hero_slides SET sort_order = ? WHERE id = ?');
  db.transaction(() => {
    orderedIds.forEach((slideId, idx) => {
      updateOrder.run(idx + 1, slideId);
    });
  })();

  res.json({ ok: true });
});

adminRouter.put('/hero-slides/:id', requireAdmin, requirePermission('content'), (req: AdminRequest, res) => {
  const id = Number(req.params.id);
  const heading = String(req.body?.heading || '').trim();
  const description = String(req.body?.description || '').trim();
  const imageUrl = sanitizeUrl(String(req.body?.imageUrl || ''));
  if (!heading || !imageUrl) {
    res.status(400).json({ error: 'Heading and image URL are required.' });
    return;
  }

  db.prepare(
    `
    UPDATE hero_slides
    SET heading = ?, description = ?, image_url = ?, primary_cta_label = ?, primary_cta_url = ?,
        secondary_cta_label = ?, secondary_cta_url = ?, text_align = ?, sort_order = ?, is_active = ?
    WHERE id = ?
  `
  ).run(
    heading,
    description,
    imageUrl,
    String(req.body?.primaryCtaLabel || 'Donate Now').trim(),
    sanitizeUrl(String(req.body?.primaryCtaUrl || '/donate')) || '/donate',
    String(req.body?.secondaryCtaLabel || 'Explore Our Work').trim(),
    sanitizeUrl(String(req.body?.secondaryCtaUrl || '/our-work')) || '/our-work',
    req.body?.textAlign === 'center' ? 'center' : 'left',
    Number(req.body?.sortOrder || 0),
    req.body?.isActive ? 1 : 0,
    id
  );
  res.json({ ok: true });
});

adminRouter.delete('/hero-slides/:id', requireAdmin, requirePermission('content'), (req: AdminRequest, res) => {
  db.prepare('DELETE FROM hero_slides WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Causes CRUD
adminRouter.get('/causes', requireAdmin, (_req, res) => {
  res.json({ causes: db.prepare('SELECT * FROM causes ORDER BY sort_order ASC, id ASC').all() });
});

adminRouter.put('/causes/:id', requireAdmin, requirePermission('content'), (req: AdminRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('UPDATE causes SET title = ?, description = ?, image_url = ?, sort_order = ?, is_active = ? WHERE id = ?').run(
    String(req.body?.title || '').trim(),
    String(req.body?.description || '').trim(),
    sanitizeUrl(String(req.body?.imageUrl || '')),
    Number(req.body?.sortOrder || 0),
    req.body?.isActive ? 1 : 0,
    id
  );
  res.json({ ok: true });
});

// Impact Metrics CRUD
adminRouter.get('/impact-metrics', requireAdmin, (_req, res) => {
  res.json({ metrics: db.prepare('SELECT * FROM impact_metrics ORDER BY sort_order ASC, id ASC').all() });
});

adminRouter.put('/impact-metrics/:id', requireAdmin, requirePermission('content'), (req: AdminRequest, res) => {
  const id = Number(req.params.id);
  db.prepare(
    'UPDATE impact_metrics SET label = ?, value_text = ?, unit_note = ?, is_verified = ?, is_visible = ?, sort_order = ? WHERE id = ?'
  ).run(
    String(req.body?.label || '').trim(),
    String(req.body?.valueText || '').trim(),
    String(req.body?.unitNote || '').trim(),
    req.body?.isVerified ? 1 : 0,
    req.body?.isVisible ? 1 : 0,
    Number(req.body?.sortOrder || 0),
    id
  );
  logAudit({
    adminUserId: req.adminUser!.id,
    action: 'impact_metric_updated',
    entityType: 'impact_metrics',
    entityId: id,
    ipAddress: getClientIp(req),
  });
  res.json({ ok: true });
});

// Donation Tiers CRUD
adminRouter.get('/donation-tiers', requireAdmin, (_req, res) => {
  res.json({ tiers: db.prepare('SELECT * FROM donation_tiers ORDER BY sort_order ASC, amount_paise ASC').all() });
});

adminRouter.put('/donation-tiers/:id', requireAdmin, requirePermission('content'), (req: AdminRequest, res) => {
  const id = Number(req.params.id);
  const amountRupees = Number(req.body?.amountRupees);
  if (!Number.isFinite(amountRupees) || amountRupees < 10) {
    res.status(400).json({ error: 'Amount must be at least ₹10.' });
    return;
  }
  db.prepare('UPDATE donation_tiers SET amount_paise = ?, label = ?, description = ?, is_active = ? WHERE id = ?').run(
    Math.round(amountRupees * 100),
    String(req.body?.label || `₹${amountRupees.toLocaleString('en-IN')}`),
    String(req.body?.description || '').trim(),
    req.body?.isActive ? 1 : 0,
    id
  );
  res.json({ ok: true });
});

// Testimonials CRUD
adminRouter.get('/testimonials', requireAdmin, (_req, res) => {
  res.json({ testimonials: db.prepare('SELECT * FROM testimonials ORDER BY sort_order ASC, id DESC').all() });
});

adminRouter.post('/testimonials', requireAdmin, requirePermission('testimonials'), (req: AdminRequest, res) => {
  const authorName = String(req.body?.authorName || '').trim();
  const location = String(req.body?.location || '').trim();
  const quote = String(req.body?.quote || '').trim();
  const photoUrl = sanitizeUrl(String(req.body?.photoUrl || ''));
  const isApproved = req.body?.isApproved ? 1 : 0;

  if (!authorName || !quote) {
    res.status(400).json({ error: 'Author name and testimonial text are required.' });
    return;
  }

  const info = db
    .prepare(
      'INSERT INTO testimonials (author_name, location, quote, photo_url, is_approved) VALUES (?, ?, ?, ?, ?)'
    )
    .run(authorName, location, quote, photoUrl, isApproved);
  res.status(201).json({ ok: true, id: info.lastInsertRowid });
});

adminRouter.put('/testimonials/:id', requireAdmin, requirePermission('testimonials'), (req: AdminRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('UPDATE testimonials SET author_name = ?, location = ?, quote = ?, photo_url = ?, is_approved = ? WHERE id = ?').run(
    String(req.body?.authorName || '').trim(),
    String(req.body?.location || '').trim(),
    String(req.body?.quote || '').trim(),
    sanitizeUrl(String(req.body?.photoUrl || '')),
    req.body?.isApproved ? 1 : 0,
    id
  );
  res.json({ ok: true });
});

adminRouter.delete('/testimonials/:id', requireAdmin, requirePermission('testimonials'), (req: AdminRequest, res) => {
  db.prepare('DELETE FROM testimonials WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// FAQs CRUD
adminRouter.get('/faqs', requireAdmin, (_req, res) => {
  res.json({ faqs: db.prepare('SELECT * FROM faqs ORDER BY sort_order ASC, id ASC').all() });
});

adminRouter.post('/faqs', requireAdmin, requirePermission('faqs'), (req: AdminRequest, res) => {
  const question = String(req.body?.question || '').trim();
  const answer = String(req.body?.answer || '').trim();
  const category = String(req.body?.category || 'General').trim();
  if (!question || !answer) {
    res.status(400).json({ error: 'Question and answer are required.' });
    return;
  }
  const info = db
    .prepare('INSERT INTO faqs (question, answer, category, sort_order, is_published) VALUES (?, ?, ?, ?, ?)')
    .run(question, answer, category, Number(req.body?.sortOrder || 0), req.body?.isPublished !== false ? 1 : 0);
  res.status(201).json({ ok: true, id: info.lastInsertRowid });
});

adminRouter.put('/faqs/:id', requireAdmin, requirePermission('faqs'), (req: AdminRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('UPDATE faqs SET question = ?, answer = ?, category = ?, sort_order = ?, is_published = ? WHERE id = ?').run(
    String(req.body?.question || '').trim(),
    String(req.body?.answer || '').trim(),
    String(req.body?.category || 'General').trim(),
    Number(req.body?.sortOrder || 0),
    req.body?.isPublished ? 1 : 0,
    id
  );
  res.json({ ok: true });
});

adminRouter.delete('/faqs/:id', requireAdmin, requirePermission('faqs'), (req: AdminRequest, res) => {
  db.prepare('DELETE FROM faqs WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Volunteers & Contact Messages & Newsletter
adminRouter.get('/volunteers', requireAdmin, (_req, res) => {
  res.json({ volunteers: db.prepare('SELECT * FROM volunteers ORDER BY id DESC').all() });
});

adminRouter.put('/volunteers/:id', requireAdmin, requirePermission('volunteers'), (req: AdminRequest, res) => {
  const status = String(req.body?.status || 'reviewed');
  if (!['new', 'reviewed', 'approved', 'archived'].includes(status)) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  db.prepare('UPDATE volunteers SET status = ? WHERE id = ?').run(status, Number(req.params.id));
  res.json({ ok: true });
});

adminRouter.get('/messages', requireAdmin, (_req, res) => {
  res.json({ messages: db.prepare('SELECT * FROM contact_messages ORDER BY id DESC').all() });
});

adminRouter.put('/messages/:id', requireAdmin, requirePermission('messages'), (req: AdminRequest, res) => {
  const status = String(req.body?.status || 'read');
  if (!['unread', 'read', 'replied', 'archived'].includes(status)) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  db.prepare('UPDATE contact_messages SET status = ? WHERE id = ?').run(status, Number(req.params.id));
  res.json({ ok: true });
});

adminRouter.get('/newsletter', requireAdmin, (_req, res) => {
  res.json({ subscribers: db.prepare('SELECT id, email, status, created_at FROM newsletter_subscribers ORDER BY id DESC').all() });
});

// Financial Reports
adminRouter.get('/reports', requireAdmin, (_req, res) => {
  const byCampaign = db
    .prepare(
      `
      SELECT COALESCE(c.title, 'General Charitable Fund') AS campaign_title,
             COUNT(CASE WHEN d.status = 'verified' THEN 1 END) AS verified_count,
             COALESCE(SUM(CASE WHEN d.status = 'verified' THEN d.amount_paise ELSE 0 END), 0) AS verified_paise,
             COUNT(CASE WHEN d.status = 'pending' THEN 1 END) AS pending_count,
             COUNT(CASE WHEN d.status = 'failed' THEN 1 END) AS failed_count
      FROM donations d
      LEFT JOIN campaigns c ON c.id = d.campaign_id
      GROUP BY d.campaign_id
      ORDER BY verified_paise DESC
    `
    )
    .all();

  const monthly = db
    .prepare(
      `
      SELECT strftime('%Y-%m', COALESCE(verified_at, created_at)) AS month,
             COUNT(CASE WHEN status = 'verified' THEN 1 END) AS verified_count,
             COALESCE(SUM(CASE WHEN status = 'verified' THEN amount_paise ELSE 0 END), 0) AS verified_paise,
             COUNT(CASE WHEN status = 'failed' THEN 1 END) AS failed_count
      FROM donations
      GROUP BY month
      ORDER BY month DESC
      LIMIT 12
    `
    )
    .all();

  res.json({ byCampaign, monthly });
});

// Settings & SEO & Legal Pages
adminRouter.get('/settings', requireAdmin, (_req, res) => {
  const settings = getAllSettingsMap();
  res.json({
    settings,
    gatewayStatus: {
      razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
      webhookConfigured: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET),
    },
    metaTrackingStatus: getMetaCapiEnvStatus(),
  });
});

adminRouter.put('/settings', requireAdmin, requirePermission('*'), (req: AdminRequest, res) => {
  const updates = req.body?.settings as Record<string, unknown> | undefined;
  if (!updates || typeof updates !== 'object') {
    res.status(400).json({ error: 'Invalid settings payload.' });
    return;
  }

  const allowedKeys = new Set([
    'org_name',
    'org_tagline',
    'logo_url',
    'website_domain',
    'contact_email',
    'contact_phone',
    'contact_hours',
    'office_address',
    'correspondence_address',
    'pan_number',
    'registration_number',
    'legal_structure',
    'legal_registration_summary',
    'status_12a_12ab',
    'status_80g',
    'status_fcra',
    'grievance_contact',
    'authorised_signatory',
    'tax_exemption_verified',
    'tax_exemption_note',
    'primary_color',
    'secondary_color',
    'accent_color',
    'show_recent_donors_public',
    'show_testimonials_section',
    'show_impact_section',
    'about_summary',
    'about_extended',
    'mission_statement',
    'vision_statement',
    'values_json',
    'why_support_json',
    'social_links_json',
    'seo_title',
    'seo_description',
    'privacy_policy',
    'terms_conditions',
    'refund_policy',
    'announcement_enabled',
    'announcement_text',
    'whatsapp_number',
    'google_maps_embed_url',
    'trust_badges_json',
  ]);

  const upsert = db.prepare(
    "INSERT INTO website_settings (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')"
  );

  db.transaction(() => {
    for (const [key, rawVal] of Object.entries(updates)) {
      if (!allowedKeys.has(key)) continue;
      let val = typeof rawVal === 'string' ? rawVal : JSON.stringify(rawVal);
      if (key === 'logo_url' || key === 'website_domain') {
        val = sanitizeUrl(val);
      }
      upsert.run(key, val);
    }
  })();

  logAudit({
    adminUserId: req.adminUser!.id,
    action: 'website_settings_updated',
    entityType: 'website_settings',
    details: { keys: Object.keys(updates).filter((k) => allowedKeys.has(k)) },
    ipAddress: getClientIp(req),
  });

  res.json({ ok: true });
});

// Admin User Management & Roles
adminRouter.get('/users', requireAdmin, requirePermission('*'), (_req, res) => {
  const users = db
    .prepare(
      `
      SELECT u.id, u.email, u.full_name, u.is_active, u.last_login_at, u.created_at,
             r.id AS role_id, r.name AS role_name, r.label AS role_label
      FROM admin_users u
      JOIN roles r ON r.id = u.role_id
      ORDER BY u.id ASC
    `
    )
    .all();
  const roles = db.prepare('SELECT id, name, label, description FROM roles ORDER BY id ASC').all();
  res.json({ users, roles });
});

adminRouter.post('/users', requireAdmin, requirePermission('*'), (req: AdminRequest, res) => {
  const fullName = String(req.body?.fullName || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const roleId = Number(req.body?.roleId);

  if (!fullName || !isValidEmail(email) || password.length < 8 || !roleId) {
    res.status(400).json({ error: 'Valid name, email, role, and 8+ character password are required.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM admin_users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'An administrator with this email already exists.' });
    return;
  }

  const info = db
    .prepare('INSERT INTO admin_users (email, full_name, password_hash, role_id, is_active) VALUES (?, ?, ?, ?, 1)')
    .run(email, fullName, hashPassword(password), roleId);

  logAudit({
    adminUserId: req.adminUser!.id,
    action: 'admin_user_created',
    entityType: 'admin_users',
    entityId: Number(info.lastInsertRowid),
    details: { email, roleId },
    ipAddress: getClientIp(req),
  });

  res.status(201).json({ ok: true, id: info.lastInsertRowid });
});

adminRouter.put('/users/:id', requireAdmin, requirePermission('*'), (req: AdminRequest, res) => {
  const id = Number(req.params.id);
  if (id === req.adminUser!.id && req.body?.isActive === false) {
    res.status(400).json({ error: 'You cannot deactivate your own active session account.' });
    return;
  }
  db.prepare("UPDATE admin_users SET role_id = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?").run(
    Number(req.body?.roleId),
    req.body?.isActive ? 1 : 0,
    id
  );
  logAudit({
    adminUserId: req.adminUser!.id,
    action: 'admin_user_updated',
    entityType: 'admin_users',
    entityId: id,
    ipAddress: getClientIp(req),
  });
  res.json({ ok: true });
});

adminRouter.get('/audit-logs', requireAdmin, requirePermission('*'), (_req, res) => {
  const logs = db
    .prepare(
      `
      SELECT a.*, u.full_name AS admin_name, u.email AS admin_email
      FROM audit_logs a
      LEFT JOIN admin_users u ON u.id = a.admin_user_id
      ORDER BY a.id DESC
      LIMIT 150
    `
    )
    .all();
  res.json({ logs });
});

// Impact Stories CRUD
adminRouter.get('/impact-stories', requireAdmin, (_req, res) => {
  res.json({ stories: db.prepare('SELECT * FROM impact_stories ORDER BY sort_order ASC, id DESC').all() });
});

adminRouter.post('/impact-stories', requireAdmin, requirePermission('content'), (req: AdminRequest, res) => {
  const title = String(req.body?.title || '').trim();
  const programName = String(req.body?.programName || req.body?.category || 'Community Support').trim();
  const location = String(req.body?.location || '').trim();
  const summary = String(req.body?.summary || '').trim();
  const storyText = String(req.body?.storyText || summary).trim();
  const imageUrl = sanitizeUrl(String(req.body?.imageUrl || ''));
  const consentVerified = req.body?.consentVerified || req.body?.hasConsent ? 1 : 0;
  const isPublished = req.body?.isPublished && consentVerified ? 1 : 0;
  const sortOrder = Number(req.body?.sortOrder || 0);

  if (!title || !summary) {
    res.status(400).json({ error: 'Story title and summary are required.' });
    return;
  }

  const info = db
    .prepare(
      `
      INSERT INTO impact_stories (title, program_name, summary, story_text, image_url, location, consent_verified, is_published, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(title, programName, summary, storyText, imageUrl, location, consentVerified, isPublished, sortOrder);

  logAudit({
    adminUserId: req.adminUser!.id,
    action: 'impact_story_created',
    entityType: 'impact_stories',
    entityId: Number(info.lastInsertRowid),
    details: { title, isPublished },
    ipAddress: getClientIp(req),
  });
  res.status(201).json({ ok: true, id: info.lastInsertRowid });
});

adminRouter.put('/impact-stories/:id', requireAdmin, requirePermission('content'), (req: AdminRequest, res) => {
  const id = Number(req.params.id);
  const title = String(req.body?.title || '').trim();
  const programName = String(req.body?.programName || req.body?.category || 'Community Support').trim();
  const location = String(req.body?.location || '').trim();
  const summary = String(req.body?.summary || '').trim();
  const storyText = String(req.body?.storyText || summary).trim();
  const imageUrl = sanitizeUrl(String(req.body?.imageUrl || ''));
  const consentVerified = req.body?.consentVerified || req.body?.hasConsent ? 1 : 0;
  const isPublished = req.body?.isPublished && consentVerified ? 1 : 0;
  const sortOrder = Number(req.body?.sortOrder || 0);

  if (!title || !summary) {
    res.status(400).json({ error: 'Story title and summary are required.' });
    return;
  }

  db.prepare(
    `
    UPDATE impact_stories
    SET title = ?, program_name = ?, summary = ?, story_text = ?, image_url = ?, location = ?, consent_verified = ?, is_published = ?, sort_order = ?
    WHERE id = ?
  `
  ).run(title, programName, summary, storyText, imageUrl, location, consentVerified, isPublished, sortOrder, id);

  logAudit({
    adminUserId: req.adminUser!.id,
    action: 'impact_story_updated',
    entityType: 'impact_stories',
    entityId: id,
    details: { title, isPublished },
    ipAddress: getClientIp(req),
  });
  res.json({ ok: true });
});

adminRouter.delete('/impact-stories/:id', requireAdmin, requirePermission('content'), (req: AdminRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM impact_stories WHERE id = ?').run(id);
  logAudit({
    adminUserId: req.adminUser!.id,
    action: 'impact_story_deleted',
    entityType: 'impact_stories',
    entityId: id,
    ipAddress: getClientIp(req),
  });
  res.json({ ok: true });
});

registerDocsAdminRoutes(adminRouter, requireAdmin, requirePermission);
registerIntelligenceAdminRoutes(adminRouter, requireAdmin, requirePermission);
