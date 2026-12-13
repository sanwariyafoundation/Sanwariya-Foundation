import crypto from 'crypto';
import express from 'express';
import QRCode from 'qrcode';
import { db } from '../db.ts';
import { getCentralFoundationInfo } from '../docsCatalog.ts';
import { claimSharedDispatchLock, finalizeSharedDispatchLock } from '../idempotencyStore.ts';
import {
  buildDonateEventId,
  dispatchMetaDonateForDonation,
  saveDonationTrackingContext,
} from '../metaCapi.ts';
import { generateDonationReceiptPdfBuffer } from '../pdfGenerator.ts';
import {
  linkDonationCreatedToBehaviour,
  markBehaviourTerminalState,
  markBehaviourUtrSubmitted,
  markBehaviourVerified,
} from '../analyticsService.ts';
import { getAllSettingsMap, getPublicSettings } from '../queries.ts';
import { isValidEmail, isValidPhone, rateLimit, safeCompareHex } from '../security.ts';

export const donationsRouter = express.Router();

export type PaymentState =
  | 'INITIATED'
  | 'PENDING'
  | 'PROCESSING'
  | 'PAYMENT_PROCESSING'
  | 'SUCCESS'
  | 'FAILED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'REFUNDED';

const ORDER_EXPIRY_MINUTES = 30;

function normalizePaymentState(state: string): PaymentState {
  if (state === 'PAYMENT_PROCESSING') return 'PROCESSING';
  return state as PaymentState;
}

function generateReceiptNumber(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SF-${y}${m}${day}-${rand}`;
}

function isPanValid(pan: string): boolean {
  if (!pan) return true;
  return /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(pan.toUpperCase());
}

function getRazorpayCredentials(): {
  keyId: string;
  keySecret: string;
  configured: boolean;
  dynamicQrEnabled: boolean;
} {
  const keyId = String(process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();
  const dynamicQrEnabled = String(process.env.RAZORPAY_ENABLE_DYNAMIC_QR || '').trim().toLowerCase() === 'true';
  return {
    keyId,
    keySecret,
    configured: Boolean(keyId && keySecret),
    dynamicQrEnabled,
  };
}

/**
 * Verified Foundation Base UPI parameters extracted from the official attached QR
 * (public/assets/aistudio/image_1b69ce0a.jpeg & public/assets/aistudio/image_54bb8687.png
 *  -> upi://pay?pa=golaaq@ibl&pn=DHAN%20BAI%20DEVI&mc=0000&mode=02&purpose=00).
 * Server env variables FOUNDATION_UPI_ID / FOUNDATION_UPI_NAME may override when switching accounts.
 */
export function getBaseUpiConfig(): {
  vpa: string;
  payeeName: string;
  merchantCode: string;
  mode: string;
  purpose: string;
} {
  const vpa = String(process.env.FOUNDATION_UPI_ID || 'golaaq@ibl').trim();
  const payeeName = String(process.env.FOUNDATION_UPI_NAME || 'DHAN BAI DEVI').trim();
  return {
    vpa,
    payeeName,
    merchantCode: '0000',
    mode: '02',
    purpose: '00',
  };
}

export function buildAmountLockedUpiUri(params: {
  amountPaise: number;
  receiptNumber: string;
}): string {
  const upi = getBaseUpiConfig();
  const amountFormatted = (params.amountPaise / 100).toFixed(2);
  const queryParts = [
    ['pa', upi.vpa],
    ['pn', upi.payeeName],
    ['mc', upi.merchantCode],
    ['mode', upi.mode],
    ['purpose', upi.purpose],
    ['am', amountFormatted],
    ['cu', 'INR'],
    ['tr', params.receiptNumber],
    ['tn', `Sanwariya Foundation ${params.receiptNumber}`],
  ]
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  return `upi://pay?${queryParts}`;
}

async function generateCleanQrDataUrl(upiUri: string): Promise<string> {
  return QRCode.toDataURL(upiUri, {
    type: 'image/png',
    width: 520,
    margin: 3,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#111827',
      light: '#FFFFFF',
    },
  });
}

async function generateCleanQrPngBuffer(upiUri: string): Promise<Buffer> {
  return QRCode.toBuffer(upiUri, {
    type: 'png',
    width: 520,
    margin: 3,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#111827',
      light: '#FFFFFF',
    },
  });
}

export function recordPaymentAudit(params: {
  donationId: number;
  receiptNumber: string;
  fromState: string;
  toState: PaymentState;
  actor: string;
  reason: string;
  gatewayRef?: string;
  metadata?: Record<string, unknown>;
}): void {
  db.prepare(
    `
    INSERT INTO payment_audit_logs (
      donation_id, receipt_number, from_state, to_state, actor, reason, gateway_ref, metadata_json
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `
  ).run(
    params.donationId,
    params.receiptNumber,
    params.fromState,
    params.toState,
    params.actor,
    params.reason,
    params.gatewayRef || '',
    JSON.stringify(params.metadata || {})
  );
}

interface RazorpayPaymentEntity {
  id?: string;
  order_id?: string;
  amount?: number;
  currency?: string;
  status?: string;
  method?: string;
  error_description?: string;
  captured?: boolean;
  notes?: Record<string, string>;
}

async function fetchRazorpayPayment(
  paymentId: string,
  keyId: string,
  keySecret: string
): Promise<{ ok: boolean; statusCode: number; payment?: RazorpayPaymentEntity }> {
  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    method: 'GET',
    headers: { Authorization: `Basic ${authHeader}` },
  });
  if (!res.ok) {
    return { ok: false, statusCode: res.status };
  }
  const payment = (await res.json()) as RazorpayPaymentEntity;
  return { ok: true, statusCode: res.status, payment };
}

async function fetchRazorpayOrderPayments(
  orderId: string,
  keyId: string,
  keySecret: string
): Promise<RazorpayPaymentEntity[]> {
  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const res = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}/payments`, {
    method: 'GET',
    headers: { Authorization: `Basic ${authHeader}` },
  });
  if (!res.ok) return [];
  const json = (await res.json()) as { items?: RazorpayPaymentEntity[] };
  return Array.isArray(json.items) ? json.items : [];
}

async function fetchRazorpayQrPayments(
  qrId: string,
  keyId: string,
  keySecret: string
): Promise<RazorpayPaymentEntity[]> {
  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const res = await fetch(`https://api.razorpay.com/v1/payments/qr_codes/${encodeURIComponent(qrId)}/payments`, {
    method: 'GET',
    headers: { Authorization: `Basic ${authHeader}` },
  });
  if (!res.ok) return [];
  const json = (await res.json()) as { items?: RazorpayPaymentEntity[] };
  return Array.isArray(json.items) ? json.items : [];
}

function validateGatewayPaymentMatch(params: {
  entity: RazorpayPaymentEntity;
  expectedOrderId?: string;
  expectedAmountPaise: number;
  expectedCurrency: string;
}): { ok: boolean; captured: boolean; reason: string } {
  const { entity, expectedOrderId, expectedAmountPaise, expectedCurrency } = params;
  if (expectedOrderId && entity.order_id && String(entity.order_id) !== expectedOrderId) {
    return { ok: false, captured: false, reason: 'Order ID mismatch with payment provider record.' };
  }
  if (Number(entity.amount) !== expectedAmountPaise) {
    return { ok: false, captured: false, reason: 'Payment amount mismatch with expected donation amount.' };
  }
  if (String(entity.currency || '').toUpperCase() !== expectedCurrency.toUpperCase()) {
    return { ok: false, captured: false, reason: 'Payment currency mismatch.' };
  }
  const st = String(entity.status || '').toLowerCase();
  if (st === 'captured') {
    return { ok: true, captured: true, reason: 'Captured by payment provider.' };
  }
  if (st === 'authorized' || st === 'created') {
    return { ok: true, captured: false, reason: `Payment currently ${st} at provider; awaiting capture.` };
  }
  return { ok: false, captured: false, reason: `Payment status at provider is ${st || 'unknown'}.` };
}

interface DonationJoinRow {
  id: number;
  receipt_number: string;
  receipt_access_token: string;
  donor_id: number;
  campaign_id: number | null;
  amount_paise: number;
  currency: string;
  donor_display_name: string;
  is_anonymous: number;
  status: string;
  payment_state: PaymentState;
  payment_gateway: string;
  gateway_order_id: string | null;
  gateway_payment_id: string | null;
  gateway_qr_id?: string;
  upi_uri?: string;
  qr_expires_at?: string;
  utr_number?: string;
  created_at: string;
  updated_at?: string;
  verified_at: string | null;
  campaign_title: string | null;
  donor_address?: string | null;
}

export function applyVerifiedPayment(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  method: string;
  verifiedVia: string;
  rawPayload: Record<string, unknown>;
  expectedAmountPaise?: number;
  expectedCurrency?: string;
  qrId?: string;
}): {
  status: string;
  paymentState: PaymentState;
  receiptNumber: string;
  accessToken: string;
  donationId: number;
  newlyVerified: boolean;
  metaDonateEventId: string;
} | null {
  return db.transaction(() => {
    const donation = (
      params.qrId
        ? db
            .prepare(
              `
              SELECT d.*, c.title AS campaign_title, dn.address AS donor_address
              FROM donations d
              LEFT JOIN campaigns c ON c.id = d.campaign_id
              LEFT JOIN donors dn ON dn.id = d.donor_id
              WHERE d.gateway_order_id = ? OR d.gateway_qr_id = ?
            `
            )
            .get(params.orderId, params.qrId)
        : db
            .prepare(
              `
              SELECT d.*, c.title AS campaign_title, dn.address AS donor_address
              FROM donations d
              LEFT JOIN campaigns c ON c.id = d.campaign_id
              LEFT JOIN donors dn ON dn.id = d.donor_id
              WHERE d.gateway_order_id = ?
            `
            )
            .get(params.orderId)
    ) as DonationJoinRow | undefined;

    if (!donation) return null;

    if (
      params.expectedAmountPaise !== undefined &&
      Number(params.expectedAmountPaise) !== donation.amount_paise
    ) {
      recordPaymentAudit({
        donationId: donation.id,
        receiptNumber: donation.receipt_number,
        fromState: normalizePaymentState(donation.payment_state),
        toState: normalizePaymentState(donation.payment_state),
        actor: params.verifiedVia,
        reason: `Rejected verification due to amount mismatch (expected ${donation.amount_paise}, got ${params.expectedAmountPaise})`,
        gatewayRef: params.paymentId,
      });
      return null;
    }

    if (
      params.expectedCurrency !== undefined &&
      String(params.expectedCurrency).toUpperCase() !== donation.currency.toUpperCase()
    ) {
      recordPaymentAudit({
        donationId: donation.id,
        receiptNumber: donation.receipt_number,
        fromState: normalizePaymentState(donation.payment_state),
        toState: normalizePaymentState(donation.payment_state),
        actor: params.verifiedVia,
        reason: `Rejected verification due to currency mismatch (${params.expectedCurrency})`,
        gatewayRef: params.paymentId,
      });
      return null;
    }

    if (donation.status === 'verified' && donation.payment_state === 'SUCCESS') {
      return {
        status: 'verified',
        paymentState: 'SUCCESS' as PaymentState,
        receiptNumber: donation.receipt_number,
        accessToken: donation.receipt_access_token,
        donationId: donation.id,
        newlyVerified: false,
        metaDonateEventId: buildDonateEventId(donation.receipt_number),
      };
    }

    const duplicatePayment = db
      .prepare('SELECT id FROM donations WHERE gateway_payment_id = ? AND id != ?')
      .get(params.paymentId, donation.id) as { id: number } | undefined;
    if (duplicatePayment) {
      recordPaymentAudit({
        donationId: donation.id,
        receiptNumber: donation.receipt_number,
        fromState: normalizePaymentState(donation.payment_state),
        toState: normalizePaymentState(donation.payment_state),
        actor: params.verifiedVia,
        reason: 'Rejected duplicate gateway payment ID already linked to another donation',
        gatewayRef: params.paymentId,
      });
      return null;
    }

    const settings = getPublicSettings();
    const ref80g = settings.tax_exemption_verified ? `80G-${donation.receipt_number}` : '';
    const orderRow = db
      .prepare('SELECT id FROM payment_orders WHERE gateway_order_id = ?')
      .get(donation.gateway_order_id || params.orderId) as { id: number } | undefined;

    db.prepare(
      `
      UPDATE donations
      SET status = 'verified',
          payment_state = 'SUCCESS',
          receipt_generated = 1,
          receipt_80g_ref = ?,
          gateway_payment_id = ?,
          verified_at = datetime('now'),
          updated_at = datetime('now')
      WHERE id = ? AND status != 'verified'
    `
    ).run(ref80g, params.paymentId, donation.id);

    db.prepare("UPDATE payment_orders SET status = 'paid' WHERE gateway_order_id = ?").run(
      donation.gateway_order_id || params.orderId
    );

    db.prepare(
      `
      INSERT INTO payment_transactions (
        donation_id, payment_order_id, gateway_payment_id, gateway_signature,
        method, amount_paise, status, verified_via, raw_payload_json
      )
      VALUES (?, ?, ?, ?, ?, ?, 'captured', ?, ?)
    `
    ).run(
      donation.id,
      orderRow?.id ?? null,
      params.paymentId,
      params.signature,
      params.method,
      donation.amount_paise,
      params.verifiedVia,
      JSON.stringify(params.rawPayload)
    );

    const snapshot = {
      orgName: settings.org_name,
      receiptNumber: donation.receipt_number,
      receipt80gRef: ref80g,
      donationDate: new Date().toISOString(),
      donorName: donation.donor_display_name,
      donorAddress: donation.donor_address || '',
      isAnonymous: Boolean(donation.is_anonymous),
      amountPaise: donation.amount_paise,
      currency: donation.currency,
      campaignTitle: donation.campaign_title || 'General Charitable Fund',
      transactionRef: params.paymentId,
      orderRef: donation.gateway_order_id || params.orderId,
      paymentMethod: params.method || 'UPI Payment',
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
    ).run(donation.id, donation.receipt_number, JSON.stringify(snapshot));

    recordPaymentAudit({
      donationId: donation.id,
      receiptNumber: donation.receipt_number,
      fromState: normalizePaymentState(donation.payment_state || 'PENDING'),
      toState: 'SUCCESS',
      actor: params.verifiedVia,
      reason: 'Payment independently verified by server',
      gatewayRef: params.paymentId,
      metadata: { orderId: donation.gateway_order_id || params.orderId, method: params.method },
    });

    markBehaviourVerified(donation.receipt_number);

    return {
      status: 'verified',
      paymentState: 'SUCCESS' as PaymentState,
      receiptNumber: donation.receipt_number,
      accessToken: donation.receipt_access_token,
      donationId: donation.id,
      newlyVerified: true,
      metaDonateEventId: buildDonateEventId(donation.receipt_number),
    };
  })();
}

export function applyTerminalNonSuccessState(params: {
  orderId: string;
  targetState: 'FAILED' | 'CANCELLED' | 'EXPIRED';
  paymentId: string;
  reason: string;
  verifiedVia: string;
  rawPayload: Record<string, unknown>;
}): { status: string; paymentState: PaymentState; receiptNumber: string; accessToken: string } | null {
  return db.transaction(() => {
    const donation = db
      .prepare('SELECT * FROM donations WHERE gateway_order_id = ?')
      .get(params.orderId) as DonationJoinRow | undefined;
    if (!donation) return null;

    if (donation.status === 'verified' || donation.payment_state === 'SUCCESS') {
      return {
        status: 'verified',
        paymentState: 'SUCCESS' as PaymentState,
        receiptNumber: donation.receipt_number,
        accessToken: donation.receipt_access_token,
      };
    }

    if (donation.payment_state === params.targetState) {
      return {
        status: 'failed',
        paymentState: params.targetState as PaymentState,
        receiptNumber: donation.receipt_number,
        accessToken: donation.receipt_access_token,
      };
    }

    const orderRow = db
      .prepare('SELECT id FROM payment_orders WHERE gateway_order_id = ?')
      .get(params.orderId) as { id: number } | undefined;

    db.prepare(
      `
      UPDATE donations
      SET status = 'failed',
          payment_state = ?,
          gateway_payment_id = COALESCE(NULLIF(?, ''), gateway_payment_id),
          updated_at = datetime('now')
      WHERE id = ? AND status != 'verified'
    `
    ).run(params.targetState, params.paymentId, donation.id);

    db.prepare(
      "UPDATE payment_orders SET status = ? WHERE gateway_order_id = ? AND status != 'paid'"
    ).run(params.targetState.toLowerCase(), params.orderId);

    db.prepare(
      `
      INSERT INTO payment_transactions (
        donation_id, payment_order_id, gateway_payment_id, gateway_signature,
        method, amount_paise, status, verified_via, raw_payload_json
      )
      VALUES (?, ?, ?, '', ?, ?, ?, ?, ?)
    `
    ).run(
      donation.id,
      orderRow?.id ?? null,
      params.paymentId || `${params.targetState.toLowerCase()}_${Date.now()}`,
      params.reason || params.targetState,
      donation.amount_paise,
      params.targetState.toLowerCase(),
      params.verifiedVia,
      JSON.stringify(params.rawPayload)
    );

    recordPaymentAudit({
      donationId: donation.id,
      receiptNumber: donation.receipt_number,
      fromState: normalizePaymentState(donation.payment_state || 'PENDING'),
      toState: params.targetState,
      actor: params.verifiedVia,
      reason: params.reason,
      gatewayRef: params.paymentId || params.orderId,
    });

    markBehaviourTerminalState(donation.receipt_number, params.targetState);

    return {
      status: 'failed',
      paymentState: params.targetState as PaymentState,
      receiptNumber: donation.receipt_number,
      accessToken: donation.receipt_access_token,
    };
  })();
}

function applyRefundedPayment(params: {
  orderId: string;
  paymentId: string;
  reason: string;
  verifiedVia: string;
  rawPayload: Record<string, unknown>;
}): void {
  db.transaction(() => {
    const donation = db
      .prepare('SELECT * FROM donations WHERE gateway_order_id = ? OR gateway_payment_id = ?')
      .get(params.orderId, params.paymentId) as DonationJoinRow | undefined;
    if (!donation || donation.payment_state === 'REFUNDED') return;

    db.prepare(
      `
      UPDATE donations
      SET status = 'refunded',
          payment_state = 'REFUNDED',
          updated_at = datetime('now')
      WHERE id = ?
    `
    ).run(donation.id);

    db.prepare("UPDATE payment_orders SET status = 'refunded' WHERE gateway_order_id = ?").run(
      donation.gateway_order_id || params.orderId
    );

    recordPaymentAudit({
      donationId: donation.id,
      receiptNumber: donation.receipt_number,
      fromState: normalizePaymentState(donation.payment_state),
      toState: 'REFUNDED',
      actor: params.verifiedVia,
      reason: params.reason,
      gatewayRef: params.paymentId || params.orderId,
      metadata: params.rawPayload,
    });
    markBehaviourTerminalState(donation.receipt_number, 'REFUNDED');
  })();
}

function expireDonationIfStale(donation: {
  id: number;
  receipt_number: string;
  payment_state: PaymentState;
  gateway_order_id: string | null;
  created_at: string;
  qr_expires_at?: string;
}): PaymentState {
  const normalized = normalizePaymentState(donation.payment_state);
  if (normalized !== 'INITIATED' && normalized !== 'PENDING' && normalized !== 'PROCESSING') {
    return normalized;
  }

  let expired = false;
  if (donation.qr_expires_at) {
    const expMs = Date.parse(donation.qr_expires_at);
    if (Number.isFinite(expMs) && Date.now() >= expMs) {
      expired = true;
    }
  } else {
    const createdMs = Date.parse(donation.created_at.replace(' ', 'T') + 'Z');
    if (Number.isFinite(createdMs) && Date.now() - createdMs >= ORDER_EXPIRY_MINUTES * 60 * 1000) {
      expired = true;
    }
  }

  if (!expired) {
    return normalized;
  }

  if (donation.gateway_order_id) {
    applyTerminalNonSuccessState({
      orderId: donation.gateway_order_id,
      targetState: 'EXPIRED',
      paymentId: '',
      reason: `Payment QR session exceeded ${ORDER_EXPIRY_MINUTES} minutes without gateway confirmation`,
      verifiedVia: 'session_expiry',
      rawPayload: { expiredAfterMinutes: ORDER_EXPIRY_MINUTES },
    });
    return 'EXPIRED';
  }
  return normalized;
}

donationsRouter.post('/create-order', rateLimit('donation_order', 25, 15 * 60 * 1000), async (req, res) => {
  try {
    const campaignIdRaw = req.body?.campaignId;
    const campaignId = campaignIdRaw ? Number(campaignIdRaw) : null;
    const amountRupees = Number(req.body?.amountRupees);
    const fullName = String(req.body?.fullName || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const rawAddress = String(req.body?.address || '').trim();
    const city = String(req.body?.city || '').trim();
    const state = String(req.body?.state || '').trim();
    const pinCode = String(req.body?.pinCode || '').trim();
    const address = [rawAddress, city, state, pinCode ? `PIN ${pinCode}` : '']
      .filter(Boolean)
      .join(', ')
      .slice(0, 320);
    const pan = String(req.body?.pan || '').trim().toUpperCase();
    const message = String(req.body?.message || '').trim().slice(0, 500);
    const isAnonymous = Boolean(req.body?.isAnonymous);
    const idempotencyKey = String(req.headers['idempotency-key'] || req.body?.idempotencyKey || '')
      .trim()
      .slice(0, 120);

    if (!Number.isFinite(amountRupees) || amountRupees < 22 || amountRupees > 10000000) {
      res.status(400).json({ error: 'Donation amount must be between ₹22 and ₹1,00,00,000.' });
      return;
    }

    const amountPaise = Math.round(amountRupees * 100);
    if (!Number.isSafeInteger(amountPaise) || amountPaise < 2200) {
      res.status(400).json({ error: 'Invalid donation amount. Minimum donation is ₹22.' });
      return;
    }

    if (fullName && (fullName.length < 2 || fullName.length > 120)) {
      res.status(400).json({ error: 'Please enter a valid full name.' });
      return;
    }
    if (email && !isValidEmail(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (phone && !isValidPhone(phone)) {
      res.status(400).json({ error: 'Please provide a valid 10-digit mobile number.' });
      return;
    }
    if (!isPanValid(pan)) {
      res.status(400).json({ error: 'PAN must follow the standard 10-character format (e.g. ABCDE1234F).' });
      return;
    }

    let campaign: { id: number; title: string; status: string } | undefined;
    if (campaignId !== null) {
      campaign = db.prepare('SELECT id, title, status FROM campaigns WHERE id = ?').get(campaignId) as
        | { id: number; title: string; status: string }
        | undefined;
      if (!campaign || campaign.status !== 'published') {
        res.status(400).json({ error: 'Selected campaign is not currently accepting donations.' });
        return;
      }
    }

    const {
      keyId: razorpayKeyId,
      keySecret: razorpaySecret,
      configured: useRazorpay,
      dynamicQrEnabled,
    } = getRazorpayCredentials();

    // Prevent duplicate submissions when client retries with the same idempotencyKey
    if (idempotencyKey) {
      const existingByKey = db
        .prepare(
          `
          SELECT d.id, d.receipt_number, d.receipt_access_token, d.amount_paise, d.payment_gateway,
                 d.gateway_order_id, d.gateway_qr_id, d.upi_uri, d.qr_expires_at, d.payment_state,
                 c.title AS campaign_title
          FROM donations d
          LEFT JOIN campaigns c ON c.id = d.campaign_id
          WHERE d.idempotency_key = ?
            AND d.amount_paise = ?
            AND d.payment_state IN ('INITIATED', 'PENDING', 'PROCESSING', 'PAYMENT_PROCESSING')
            AND d.created_at >= datetime('now', '-15 minutes')
          ORDER BY d.id DESC LIMIT 1
        `
        )
        .get(idempotencyKey, amountPaise) as
        | {
            id: number;
            receipt_number: string;
            receipt_access_token: string;
            amount_paise: number;
            payment_gateway: string;
            gateway_order_id: string | null;
            gateway_qr_id: string;
            upi_uri: string;
            qr_expires_at: string;
            payment_state: PaymentState;
            campaign_title: string | null;
          }
        | undefined;

      if (existingByKey && existingByKey.gateway_order_id) {
        saveDonationTrackingContext(existingByKey.id, req);
        linkDonationCreatedToBehaviour({
          donationId: existingByKey.id,
          receiptNumber: existingByKey.receipt_number,
          campaignId,
          amountPaise: existingByKey.amount_paise,
          analyticsContext: req.body?.analyticsContext,
        });
        const upiUri =
          existingByKey.upi_uri ||
          buildAmountLockedUpiUri({
            amountPaise: existingByKey.amount_paise,
            receiptNumber: existingByKey.receipt_number,
          });
        const qrDataUrl = await generateCleanQrDataUrl(upiUri);
        res.status(200).json({
          idempotent: true,
          mode: existingByKey.payment_gateway === 'razorpay' && useRazorpay ? 'razorpay' : 'upi_qr',
          keyId: existingByKey.payment_gateway === 'razorpay' && useRazorpay ? razorpayKeyId : null,
          orderId: existingByKey.gateway_order_id,
          gatewayQrId: existingByKey.gateway_qr_id || null,
          donationId: existingByKey.id,
          receiptNumber: existingByKey.receipt_number,
          accessToken: existingByKey.receipt_access_token,
          amountPaise: existingByKey.amount_paise,
          amountFormatted: (existingByKey.amount_paise / 100).toFixed(2),
          currency: 'INR',
          paymentState: normalizePaymentState(existingByKey.payment_state),
          beneficiaryLabel: 'Verified Foundation Account',
          upiUri,
          qrDataUrl,
          expiresAt: existingByKey.qr_expires_at || null,
          campaignTitle: existingByKey.campaign_title || 'General Charitable Fund',
        });
        return;
      }
    }

    const receiptNumber = generateReceiptNumber();
    const accessToken = crypto.randomBytes(24).toString('hex');
    const resolvedFullName = fullName || 'Supporter';
    const resolvedEmail = email || `supporter+${receiptNumber.toLowerCase()}@guest.local`;
    const resolvedPhone = phone || '';
    const expiresAtIso = new Date(Date.now() + ORDER_EXPIRY_MINUTES * 60 * 1000).toISOString();

    const initialOrderId = `order_init_${crypto.randomBytes(8).toString('hex')}`;
    let upiUri = buildAmountLockedUpiUri({ amountPaise, receiptNumber });
    let gatewayQrId = '';

    // Step 1: Record INITIATED donation order safely in DB before calling payment provider
    const { donationId } = db.transaction(() => {
      const existingDonor = db.prepare('SELECT id FROM donors WHERE email = ?').get(resolvedEmail) as
        | { id: number }
        | undefined;

      let donorId: number;
      if (existingDonor) {
        donorId = existingDonor.id;
        db.prepare(
          `
          UPDATE donors
          SET full_name = ?, phone = COALESCE(NULLIF(?, ''), phone), address = COALESCE(NULLIF(?, ''), address),
              pan = COALESCE(NULLIF(?, ''), pan), updated_at = datetime('now')
          WHERE id = ?
        `
        ).run(resolvedFullName, resolvedPhone, address, pan, donorId);
      } else {
        const donorInfo = db
          .prepare(
            `
            INSERT INTO donors (full_name, email, phone, address, pan, anonymous_default)
            VALUES (?, ?, ?, ?, ?, ?)
          `
          )
          .run(resolvedFullName, resolvedEmail, resolvedPhone, address, pan, isAnonymous ? 1 : 0);
        donorId = Number(donorInfo.lastInsertRowid);
      }

      const donationInfo = db
        .prepare(
          `
          INSERT INTO donations (
            receipt_number, receipt_access_token, donor_id, campaign_id,
            amount_paise, currency, donor_display_name, is_anonymous,
            message, status, payment_state, idempotency_key, payment_gateway,
            gateway_order_id, gateway_qr_id, upi_uri, qr_expires_at
          )
          VALUES (?, ?, ?, ?, ?, 'INR', ?, ?, ?, 'pending', 'INITIATED', ?, ?, ?, '', ?, ?)
        `
        )
        .run(
          receiptNumber,
          accessToken,
          donorId,
          campaignId,
          amountPaise,
          resolvedFullName,
          isAnonymous ? 1 : 0,
          message,
          idempotencyKey,
          useRazorpay ? 'razorpay' : 'upi_qr',
          initialOrderId,
          upiUri,
          expiresAtIso
        );

      const createdDonationId = Number(donationInfo.lastInsertRowid);

      recordPaymentAudit({
        donationId: createdDonationId,
        receiptNumber,
        fromState: '',
        toState: 'INITIATED',
        actor: 'donor_checkout',
        reason: 'Donation order initiated by visitor',
        gatewayRef: initialOrderId,
        metadata: { amountPaise, campaignId },
      });

      return { donationId: createdDonationId };
    })();

    saveDonationTrackingContext(donationId, req);
    linkDonationCreatedToBehaviour({
      donationId,
      receiptNumber,
      campaignId,
      amountPaise,
      analyticsContext: req.body?.analyticsContext,
    });

    let gatewayOrderId = initialOrderId;
    let rawOrderResponse: Record<string, unknown> = {};

    if (useRazorpay) {
      const authHeader = Buffer.from(`${razorpayKeyId}:${razorpaySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: receiptNumber,
          notes: {
            campaign_id: campaignId ? String(campaignId) : 'general_fund',
            campaign_title: campaign?.title || 'Sanwariya Foundation General Fund',
          },
        }),
      });
      const rzpBody = (await rzpRes.json()) as Record<string, unknown>;
      if (!rzpRes.ok || typeof rzpBody.id !== 'string') {
        applyTerminalNonSuccessState({
          orderId: initialOrderId,
          targetState: 'FAILED',
          paymentId: '',
          reason: 'Payment gateway order creation failed',
          verifiedVia: 'razorpay_order_api',
          rawPayload: rzpBody,
        });
        res.status(502).json({
          error: 'Unable to initialise payment order with the payment gateway. Please try again.',
        });
        return;
      }
      gatewayOrderId = rzpBody.id;
      rawOrderResponse = rzpBody;

      // Optionally generate a single-use fixed-amount Razorpay UPI QR when merchant QR API is active
      if (dynamicQrEnabled) {
        try {
          const qrRes = await fetch('https://api.razorpay.com/v1/payments/qr_codes', {
            method: 'POST',
            headers: {
              Authorization: `Basic ${authHeader}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              type: 'upi_qr',
              name: 'Sanwariya Foundation',
              usage: 'single_use',
              fixed_amount: true,
              payment_amount: amountPaise,
              description: `Donation ${receiptNumber}`,
              close_by: Math.floor(Date.parse(expiresAtIso) / 1000),
              notes: {
                receipt_number: receiptNumber,
                order_id: gatewayOrderId,
                campaign_id: campaignId ? String(campaignId) : 'general_fund',
              },
            }),
          });
          const qrBody = (await qrRes.json()) as Record<string, unknown>;
          if (qrRes.ok && typeof qrBody.id === 'string') {
            gatewayQrId = qrBody.id;
            if (typeof qrBody.image_content === 'string' && qrBody.image_content.startsWith('upi://')) {
              upiUri = qrBody.image_content;
            }
            rawOrderResponse = { ...rawOrderResponse, razorpayQr: qrBody };
          }
        } catch {
          // Keep standard amount-locked UPI URI + Razorpay order checkout
        }
      }
    } else {
      gatewayOrderId = `order_qr_${crypto.randomBytes(8).toString('hex')}`;
      rawOrderResponse = {
        id: gatewayOrderId,
        entity: 'upi_qr_order',
        amount: amountPaise,
        currency: 'INR',
        receipt: receiptNumber,
        expiresAt: expiresAtIso,
      };
    }

    const qrDataUrl = await generateCleanQrDataUrl(upiUri);

    // Step 2: Transition INITIATED -> PENDING and persist gateway order ID, QR ID & exact UPI URI
    db.transaction(() => {
      db.prepare(
        `
        UPDATE donations
        SET gateway_order_id = ?,
            gateway_qr_id = ?,
            upi_uri = ?,
            qr_expires_at = ?,
            payment_state = 'PENDING',
            updated_at = datetime('now')
        WHERE id = ?
      `
      ).run(gatewayOrderId, gatewayQrId, upiUri, expiresAtIso, donationId);

      db.prepare(
        `
        INSERT INTO payment_orders (donation_id, gateway, gateway_order_id, amount_paise, currency, status, receipt_ref, raw_response_json)
        VALUES (?, ?, ?, ?, 'INR', 'created', ?, ?)
      `
      ).run(
        donationId,
        useRazorpay ? 'razorpay' : 'upi_qr',
        gatewayOrderId,
        amountPaise,
        receiptNumber,
        JSON.stringify(rawOrderResponse)
      );

      recordPaymentAudit({
        donationId,
        receiptNumber,
        fromState: 'INITIATED',
        toState: 'PENDING',
        actor: useRazorpay ? 'razorpay_order_api' : 'upi_qr_generator',
        reason: useRazorpay
          ? 'Amount-specific payment order & QR registered with gateway; awaiting payment'
          : 'Amount-locked dynamic UPI QR generated; awaiting verified payment confirmation',
        gatewayRef: gatewayQrId || gatewayOrderId,
        metadata: { amountPaise, amountFormatted: (amountPaise / 100).toFixed(2), receiptNumber },
      });
    })();

    res.status(201).json({
      mode: useRazorpay ? 'razorpay' : 'upi_qr',
      keyId: useRazorpay ? razorpayKeyId : null,
      orderId: gatewayOrderId,
      gatewayQrId: gatewayQrId || null,
      donationId,
      receiptNumber,
      accessToken,
      amountPaise,
      amountFormatted: (amountPaise / 100).toFixed(2),
      currency: 'INR',
      paymentState: 'PENDING',
      beneficiaryLabel: 'Verified Foundation Account',
      upiUri,
      qrDataUrl,
      expiresAt: expiresAtIso,
      campaignTitle: campaign?.title || 'General Charitable Fund',
      donorPrefill:
        fullName || email || phone
          ? {
              name: fullName,
              email,
              contact: phone,
            }
          : undefined,
    });
  } catch (err) {
    console.error('Create order error:', err);
    res.status(500).json({ error: 'Unable to create donation order.' });
  }
});

// Stream exact server-generated PNG QR image for a valid active donation
donationsRouter.get('/qr/:receiptNumber', async (req, res) => {
  const receiptNumber = String(req.params.receiptNumber || '').trim();
  const token = String(req.query.token || '').trim();
  if (!receiptNumber || !token) {
    res.status(400).json({ error: 'Missing QR reference parameters.' });
    return;
  }

  const row = db
    .prepare(
      `
      SELECT id, receipt_number, receipt_access_token, amount_paise, payment_state,
             gateway_order_id, upi_uri, qr_expires_at, created_at
      FROM donations
      WHERE receipt_number = ?
    `
    )
    .get(receiptNumber) as
    | {
        id: number;
        receipt_number: string;
        receipt_access_token: string;
        amount_paise: number;
        payment_state: PaymentState;
        gateway_order_id: string | null;
        upi_uri: string;
        qr_expires_at: string;
        created_at: string;
      }
    | undefined;

  if (!row || !safeCompareHex(row.receipt_access_token, token)) {
    res.status(404).json({ error: 'QR payment request not found.' });
    return;
  }

  const state = expireDonationIfStale(row);
  if (state !== 'INITIATED' && state !== 'PENDING' && state !== 'PROCESSING') {
    res.status(410).json({ error: `Payment request is ${state} and QR is no longer active.` });
    return;
  }

  const upiUri =
    row.upi_uri ||
    buildAmountLockedUpiUri({
      amountPaise: row.amount_paise,
      receiptNumber: row.receipt_number,
    });
  const pngBuffer = await generateCleanQrPngBuffer(upiUri);
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'no-store');
  res.send(pngBuffer);
});

// Mark checkout / QR payment attempt as PROCESSING (never SUCCESS)
donationsRouter.post('/processing', rateLimit('donation_proc', 40, 15 * 60 * 1000), (req, res) => {
  const orderId = String(req.body?.orderId || '').trim();
  const accessToken = String(req.body?.accessToken || '').trim();
  if (!orderId || !accessToken) {
    res.status(400).json({ error: 'Missing order parameters.' });
    return;
  }

  const donation = db
    .prepare(
      'SELECT id, receipt_number, receipt_access_token, payment_state, status, gateway_order_id, created_at, qr_expires_at FROM donations WHERE gateway_order_id = ?'
    )
    .get(orderId) as DonationJoinRow | undefined;

  if (!donation || !safeCompareHex(donation.receipt_access_token, accessToken)) {
    res.status(403).json({ error: 'Invalid verification token.' });
    return;
  }

  const currentState = expireDonationIfStale(donation);
  if (currentState === 'INITIATED' || currentState === 'PENDING') {
    db.transaction(() => {
      db.prepare(
        "UPDATE donations SET payment_state = 'PROCESSING', updated_at = datetime('now') WHERE id = ?"
      ).run(donation.id);
      recordPaymentAudit({
        donationId: donation.id,
        receiptNumber: donation.receipt_number,
        fromState: currentState,
        toState: 'PROCESSING',
        actor: 'checkout_opened',
        reason: 'Donor initiated UPI / gateway payment flow',
        gatewayRef: orderId,
      });
    })();
    res.json({ status: 'pending', paymentState: 'PROCESSING' });
    return;
  }

  res.json({ status: donation.status, paymentState: normalizePaymentState(currentState) });
});

// Record donor-submitted 12-digit UPI UTR / Transaction Reference for verification (NEVER marks SUCCESS)
donationsRouter.post('/submit-utr', rateLimit('donation_utr', 25, 15 * 60 * 1000), (req, res) => {
  const orderId = String(req.body?.orderId || '').trim();
  const accessToken = String(req.body?.accessToken || '').trim();
  const utrRaw = String(req.body?.utrNumber || '').trim().toUpperCase();

  if (!orderId || !accessToken) {
    res.status(400).json({ error: 'Missing order parameters.' });
    return;
  }
  if (!/^[A-Z0-9]{10,22}$/.test(utrRaw)) {
    res.status(400).json({
      error: 'Please enter a valid 10 to 22 character UPI Reference / UTR number (e.g. 12-digit UPI Ref ID).',
    });
    return;
  }

  const donation = db
    .prepare('SELECT * FROM donations WHERE gateway_order_id = ?')
    .get(orderId) as DonationJoinRow | undefined;

  if (!donation || !safeCompareHex(donation.receipt_access_token, accessToken)) {
    res.status(403).json({ error: 'Invalid verification token.' });
    return;
  }

  const currentState = expireDonationIfStale(donation);
  if (currentState === 'SUCCESS' || donation.status === 'verified') {
    res.json({
      status: 'verified',
      paymentState: 'SUCCESS',
      receiptNumber: donation.receipt_number,
      accessToken: donation.receipt_access_token,
    });
    return;
  }
  if (currentState === 'EXPIRED' || currentState === 'CANCELLED' || currentState === 'FAILED' || currentState === 'REFUNDED') {
    res.status(409).json({
      status: 'failed',
      paymentState: currentState,
      error: `This payment session is ${currentState} and cannot accept a transaction reference.`,
    });
    return;
  }

  const duplicateUtr = db
    .prepare('SELECT id FROM donations WHERE (utr_number = ? OR gateway_payment_id = ?) AND id != ?')
    .get(utrRaw, utrRaw, donation.id) as { id: number } | undefined;

  if (duplicateUtr) {
    res.status(409).json({ error: 'This UPI Reference / UTR number is already linked to another donation.' });
    return;
  }

  db.transaction(() => {
    db.prepare(
      "UPDATE donations SET utr_number = ?, payment_state = 'PROCESSING', updated_at = datetime('now') WHERE id = ? AND status != 'verified'"
    ).run(utrRaw, donation.id);

    recordPaymentAudit({
      donationId: donation.id,
      receiptNumber: donation.receipt_number,
      fromState: currentState,
      toState: 'PROCESSING',
      actor: 'donor_utr_submission',
      reason: 'Donor submitted UPI UTR reference; awaiting payment confirmation & reconciliation',
      gatewayRef: utrRaw,
    });
  })();

  markBehaviourUtrSubmitted(donation.receipt_number);

  res.json({
    status: 'pending',
    paymentState: 'PROCESSING',
    utrNumber: utrRaw,
    receiptNumber: donation.receipt_number,
    message: 'UPI transaction reference saved. Your donation remains pending until verified.',
  });
});

// Handle checkout window dismissal / manual cancel -> CANCELLED (unless gateway actually captured payment)
donationsRouter.post('/cancel', rateLimit('donation_cancel', 40, 15 * 60 * 1000), async (req, res) => {
  const orderId = String(req.body?.orderId || '').trim();
  const accessToken = String(req.body?.accessToken || '').trim();
  if (!orderId || !accessToken) {
    res.status(400).json({ error: 'Missing order parameters.' });
    return;
  }

  const donation = db
    .prepare('SELECT * FROM donations WHERE gateway_order_id = ?')
    .get(orderId) as DonationJoinRow | undefined;

  if (!donation || !safeCompareHex(donation.receipt_access_token, accessToken)) {
    res.status(403).json({ error: 'Invalid verification token.' });
    return;
  }

  if (donation.status === 'verified' && donation.payment_state === 'SUCCESS') {
    await dispatchMetaDonateForDonation(donation.id);
    res.json({
      status: 'verified',
      paymentState: 'SUCCESS',
      receiptNumber: donation.receipt_number,
      accessToken: donation.receipt_access_token,
      metaDonateEventId: buildDonateEventId(donation.receipt_number),
    });
    return;
  }

  // Re-check gateway first in case donor completed payment just before cancelling
  const { keyId, keySecret, configured } = getRazorpayCredentials();
  if (configured && donation.payment_gateway === 'razorpay') {
    const items = [
      ...(await fetchRazorpayOrderPayments(orderId, keyId, keySecret)),
      ...(donation.gateway_qr_id ? await fetchRazorpayQrPayments(donation.gateway_qr_id, keyId, keySecret) : []),
    ];
    for (const entity of items) {
      const check = validateGatewayPaymentMatch({
        entity,
        expectedOrderId: entity.order_id ? orderId : undefined,
        expectedAmountPaise: donation.amount_paise,
        expectedCurrency: donation.currency,
      });
      if (check.ok && check.captured && entity.id) {
        const expectedSig = crypto
          .createHmac('sha256', keySecret)
          .update(`${orderId}|${entity.id}`)
          .digest('hex');
        const verified = applyVerifiedPayment({
          orderId,
          paymentId: entity.id,
          signature: expectedSig,
          method: String(entity.method || 'UPI Payment'),
          verifiedVia: 'razorpay_reconcile_on_cancel',
          rawPayload: entity as unknown as Record<string, unknown>,
          expectedAmountPaise: Number(entity.amount),
          expectedCurrency: String(entity.currency || 'INR'),
          qrId: donation.gateway_qr_id || undefined,
        });
        if (verified) {
          if (verified.status === 'verified' && verified.paymentState === 'SUCCESS') {
            await dispatchMetaDonateForDonation(verified.donationId);
          }
          res.json(verified);
          return;
        }
      }
      if (check.ok && !check.captured) {
        res.json({
          status: 'pending',
          paymentState: 'PROCESSING',
          receiptNumber: donation.receipt_number,
          accessToken: donation.receipt_access_token,
        });
        return;
      }
    }
  }

  const cancelled = applyTerminalNonSuccessState({
    orderId,
    targetState: 'CANCELLED',
    paymentId: '',
    reason: 'Donor closed or cancelled the payment request before completion',
    verifiedVia: 'donor_dismiss',
    rawPayload: { cancelledByDonor: true },
  });

  res.json(
    cancelled || {
      status: 'failed',
      paymentState: 'CANCELLED',
      receiptNumber: donation.receipt_number,
      accessToken: donation.receipt_access_token,
    }
  );
});

// Strict Server-Side Payment Verification (NEVER trusts client-supplied success flags)
donationsRouter.post('/verify', rateLimit('donation_verify', 40, 15 * 60 * 1000), async (req, res) => {
  try {
    const orderId = String(req.body?.orderId || '').trim();
    const paymentId = String(req.body?.paymentId || '').trim();
    const signature = String(req.body?.signature || '').trim();
    const accessToken = String(req.body?.accessToken || '').trim();
    const outcome = String(req.body?.outcome || req.body?.sandboxOutcome || '').trim();
    const method = String(req.body?.method || 'UPI Payment').trim();

    if (!orderId || !accessToken) {
      res.status(400).json({ error: 'Missing order verification parameters.' });
      return;
    }

    const donation = db
      .prepare('SELECT * FROM donations WHERE gateway_order_id = ?')
      .get(orderId) as DonationJoinRow | undefined;

    if (!donation || !safeCompareHex(donation.receipt_access_token, accessToken)) {
      res.status(403).json({ error: 'Invalid verification token for this donation.' });
      return;
    }

    if (donation.status === 'verified' && donation.payment_state === 'SUCCESS') {
      await dispatchMetaDonateForDonation(donation.id);
      res.json({
        status: 'verified',
        paymentState: 'SUCCESS',
        receiptNumber: donation.receipt_number,
        accessToken: donation.receipt_access_token,
        metaDonateEventId: buildDonateEventId(donation.receipt_number),
      });
      return;
    }

    const postExpiry = expireDonationIfStale(donation);
    if (postExpiry === 'EXPIRED') {
      res.status(410).json({
        status: 'failed',
        paymentState: 'EXPIRED',
        receiptNumber: donation.receipt_number,
        accessToken: donation.receipt_access_token,
        error: 'This QR payment session has expired. Please start a fresh donation request.',
      });
      return;
    }

    const { keyId, keySecret, configured: isRazorpayConfigured } = getRazorpayCredentials();

    // Never allow simulated/client-asserted success when acquiring gateway API is not configured
    if (!isRazorpayConfigured || donation.payment_gateway !== 'razorpay') {
      if (outcome === 'failed') {
        const failed = applyTerminalNonSuccessState({
          orderId,
          targetState: 'FAILED',
          paymentId: '',
          reason: 'Payment reported as failed',
          verifiedVia: 'gateway_unconfigured_failure',
          rawPayload: { outcome },
        });
        res.json(failed);
        return;
      }

      recordPaymentAudit({
        donationId: donation.id,
        receiptNumber: donation.receipt_number,
        fromState: normalizePaymentState(donation.payment_state),
        toState: normalizePaymentState(donation.payment_state),
        actor: 'verify_endpoint',
        reason: 'Rejected client verification request because automatic gateway verification is not configured',
        gatewayRef: orderId,
        metadata: { attemptedOutcome: outcome || 'none' },
      });

      res.status(409).json({
        status: 'pending',
        paymentState: normalizePaymentState(donation.payment_state),
        verified: false,
        receiptNumber: donation.receipt_number,
        accessToken: donation.receipt_access_token,
        error:
          'Payment cannot be confirmed automatically without acquiring gateway confirmation. Submit your UPI Reference ID or wait for verification.',
      });
      return;
    }

    if (outcome === 'failed') {
      const result = applyTerminalNonSuccessState({
        orderId,
        targetState: 'FAILED',
        paymentId: paymentId || '',
        reason: 'Payment declined or failed at gateway checkout',
        verifiedVia: 'razorpay_checkout_failed',
        rawPayload: { orderId, paymentId },
      });
      res.json(result);
      return;
    }

    if (!paymentId || !signature) {
      res.status(400).json({ error: 'Missing payment gateway signature or payment reference.' });
      return;
    }

    // 1. Verify Razorpay Checkout HMAC signature
    const expectedSig = crypto
      .createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    if (!safeCompareHex(expectedSig, signature)) {
      applyTerminalNonSuccessState({
        orderId,
        targetState: 'FAILED',
        paymentId,
        reason: 'Invalid payment gateway HMAC signature',
        verifiedVia: 'signature_mismatch',
        rawPayload: { orderId, paymentId },
      });
      res.status(400).json({ error: 'Payment signature verification failed.' });
      return;
    }

    // 2. Independently query Razorpay's official Payments API to verify amount, currency, order ID, and captured status
    const gatewayFetch = await fetchRazorpayPayment(paymentId, keyId, keySecret);
    if (!gatewayFetch.ok || !gatewayFetch.payment) {
      recordPaymentAudit({
        donationId: donation.id,
        receiptNumber: donation.receipt_number,
        fromState: normalizePaymentState(donation.payment_state),
        toState: normalizePaymentState(donation.payment_state),
        actor: 'razorpay_api_check',
        reason: `Unable to confirm payment ${paymentId} with provider API (HTTP ${gatewayFetch.statusCode})`,
        gatewayRef: paymentId,
      });
      res.status(502).json({
        status: 'pending',
        paymentState: 'PENDING',
        receiptNumber: donation.receipt_number,
        accessToken: donation.receipt_access_token,
        error: 'Could not reach payment provider to independently verify payment yet. Your payment remains pending verification.',
      });
      return;
    }

    const matchCheck = validateGatewayPaymentMatch({
      entity: gatewayFetch.payment,
      expectedOrderId: orderId,
      expectedAmountPaise: donation.amount_paise,
      expectedCurrency: donation.currency,
    });

    if (!matchCheck.ok) {
      applyTerminalNonSuccessState({
        orderId,
        targetState: 'FAILED',
        paymentId,
        reason: matchCheck.reason,
        verifiedVia: 'razorpay_api_mismatch',
        rawPayload: gatewayFetch.payment as unknown as Record<string, unknown>,
      });
      res.status(400).json({ error: matchCheck.reason });
      return;
    }

    if (!matchCheck.captured) {
      db.transaction(() => {
        db.prepare(
          "UPDATE donations SET payment_state = 'PROCESSING', gateway_payment_id = ?, updated_at = datetime('now') WHERE id = ?"
        ).run(paymentId, donation.id);
        recordPaymentAudit({
          donationId: donation.id,
          receiptNumber: donation.receipt_number,
          fromState: normalizePaymentState(donation.payment_state),
          toState: 'PROCESSING',
          actor: 'razorpay_api_check',
          reason: matchCheck.reason,
          gatewayRef: paymentId,
        });
      })();

      res.json({
        status: 'pending',
        paymentState: 'PROCESSING',
        receiptNumber: donation.receipt_number,
        accessToken: donation.receipt_access_token,
      });
      return;
    }

    saveDonationTrackingContext(donation.id, req);

    const result = applyVerifiedPayment({
      orderId,
      paymentId,
      signature,
      method: String(gatewayFetch.payment.method || method),
      verifiedVia: 'razorpay_api_verified',
      rawPayload: gatewayFetch.payment as unknown as Record<string, unknown>,
      expectedAmountPaise: Number(gatewayFetch.payment.amount),
      expectedCurrency: String(gatewayFetch.payment.currency || 'INR'),
    });

    if (!result) {
      res.status(409).json({ error: 'Payment verification could not be applied due to duplicate or mismatched reference.' });
      return;
    }

    if (result.status === 'verified' && result.paymentState === 'SUCCESS') {
      await dispatchMetaDonateForDonation(result.donationId);
    }

    res.json(result);
  } catch (err) {
    console.error('Payment verify error:', err);
    res.status(500).json({ error: 'Unable to verify payment status right now.' });
  }
});

donationsRouter.get('/status/:receiptNumber', async (req, res) => {
  const receiptNumber = String(req.params.receiptNumber || '').trim();
  const token = String(req.query.token || '').trim();
  const recheck = String(req.query.recheck || '') === '1';

  if (!receiptNumber || !token) {
    res.status(400).json({ error: 'Receipt number and access token are required.' });
    return;
  }

  let row = db
    .prepare(
      `
      SELECT
        d.id, d.receipt_number, d.receipt_access_token, d.amount_paise, d.currency,
        d.donor_display_name, d.is_anonymous, d.status, d.payment_state, d.payment_gateway,
        d.gateway_order_id, d.gateway_payment_id, d.gateway_qr_id, d.upi_uri, d.qr_expires_at,
        d.utr_number, d.created_at, d.verified_at,
        c.title AS campaign_title, c.slug AS campaign_slug,
        r.snapshot_json
      FROM donations d
      LEFT JOIN campaigns c ON c.id = d.campaign_id
      LEFT JOIN donation_receipts r ON r.donation_id = d.id
      WHERE d.receipt_number = ?
    `
    )
    .get(receiptNumber) as
    | {
        id: number;
        receipt_number: string;
        receipt_access_token: string;
        amount_paise: number;
        currency: string;
        donor_display_name: string;
        is_anonymous: number;
        status: string;
        payment_state: PaymentState;
        payment_gateway: string;
        gateway_order_id: string | null;
        gateway_payment_id: string | null;
        gateway_qr_id: string;
        upi_uri: string;
        qr_expires_at: string;
        utr_number: string;
        created_at: string;
        verified_at: string | null;
        campaign_title: string | null;
        campaign_slug: string | null;
        snapshot_json: string | null;
      }
    | undefined;

  if (!row || !safeCompareHex(row.receipt_access_token, token)) {
    res.status(404).json({ error: 'Donation record not found or invalid access token.' });
    return;
  }

  // Re-check against official provider API if requested and still awaiting confirmation
  const { keyId, keySecret, configured: isRazorpayConfigured } = getRazorpayCredentials();
  const normalizedBeforeRecheck = normalizePaymentState(row.payment_state);
  if (
    recheck &&
    isRazorpayConfigured &&
    row.payment_gateway === 'razorpay' &&
    row.gateway_order_id &&
    (normalizedBeforeRecheck === 'INITIATED' ||
      normalizedBeforeRecheck === 'PENDING' ||
      normalizedBeforeRecheck === 'PROCESSING')
  ) {
    const items = [
      ...(await fetchRazorpayOrderPayments(row.gateway_order_id, keyId, keySecret)),
      ...(row.gateway_qr_id ? await fetchRazorpayQrPayments(row.gateway_qr_id, keyId, keySecret) : []),
    ];
    let sawCaptured = false;
    let sawPending = false;
    let failedEntity: RazorpayPaymentEntity | null = null;

    for (const entity of items) {
      const check = validateGatewayPaymentMatch({
        entity,
        expectedOrderId: entity.order_id ? row.gateway_order_id : undefined,
        expectedAmountPaise: row.amount_paise,
        expectedCurrency: row.currency,
      });
      if (check.ok && check.captured && entity.id) {
        const expectedSig = crypto
          .createHmac('sha256', keySecret)
          .update(`${row.gateway_order_id}|${entity.id}`)
          .digest('hex');
        const verified = applyVerifiedPayment({
          orderId: row.gateway_order_id,
          paymentId: entity.id,
          signature: expectedSig,
          method: String(entity.method || 'UPI Payment'),
          verifiedVia: 'razorpay_status_recheck',
          rawPayload: entity as unknown as Record<string, unknown>,
          expectedAmountPaise: Number(entity.amount),
          expectedCurrency: String(entity.currency || 'INR'),
          qrId: row.gateway_qr_id || undefined,
        });
        if (verified && verified.status === 'verified' && verified.paymentState === 'SUCCESS') {
          await dispatchMetaDonateForDonation(verified.donationId);
        }
        sawCaptured = true;
        break;
      } else if (check.ok && !check.captured) {
        sawPending = true;
      } else if (String(entity.status || '').toLowerCase() === 'failed') {
        failedEntity = entity;
      }
    }

    if (!sawCaptured && !sawPending && failedEntity && items.length > 0) {
      applyTerminalNonSuccessState({
        orderId: row.gateway_order_id,
        targetState: 'FAILED',
        paymentId: String(failedEntity.id || ''),
        reason: String(failedEntity.error_description || 'Payment failed at gateway'),
        verifiedVia: 'razorpay_status_recheck',
        rawPayload: failedEntity as unknown as Record<string, unknown>,
      });
    }

    row = db
      .prepare(
        `
        SELECT
          d.id, d.receipt_number, d.receipt_access_token, d.amount_paise, d.currency,
          d.donor_display_name, d.is_anonymous, d.status, d.payment_state, d.payment_gateway,
          d.gateway_order_id, d.gateway_payment_id, d.gateway_qr_id, d.upi_uri, d.qr_expires_at,
          d.utr_number, d.created_at, d.verified_at,
          c.title AS campaign_title, c.slug AS campaign_slug,
          r.snapshot_json
        FROM donations d
        LEFT JOIN campaigns c ON c.id = d.campaign_id
        LEFT JOIN donation_receipts r ON r.donation_id = d.id
        WHERE d.receipt_number = ?
      `
      )
      .get(receiptNumber) as typeof row;
  }

  let effectiveState = normalizePaymentState(row.payment_state);
  const postExpiry = expireDonationIfStale({
    id: row.id,
    receipt_number: row.receipt_number,
    payment_state: row.payment_state,
    gateway_order_id: row.gateway_order_id,
    created_at: row.created_at,
    qr_expires_at: row.qr_expires_at,
  });
  if (postExpiry !== effectiveState) {
    effectiveState = postExpiry;
    row.status = 'failed';
  }

  const isStrictlyVerified = row.status === 'verified' && effectiveState === 'SUCCESS';
  const isActiveQr =
    effectiveState === 'INITIATED' || effectiveState === 'PENDING' || effectiveState === 'PROCESSING';

  let qrDataUrl: string | null = null;
  let upiUri: string | null = null;
  if (isActiveQr) {
    upiUri =
      row.upi_uri ||
      buildAmountLockedUpiUri({
        amountPaise: row.amount_paise,
        receiptNumber: row.receipt_number,
      });
    qrDataUrl = await generateCleanQrDataUrl(upiUri);
  }

  let receiptSnapshot: Record<string, unknown> | null = null;
  if (row.snapshot_json && isStrictlyVerified) {
    try {
      receiptSnapshot = JSON.parse(row.snapshot_json) as Record<string, unknown>;
    } catch {
      receiptSnapshot = null;
    }
  }

  res.json({
    receiptNumber: row.receipt_number,
    status: isStrictlyVerified ? 'verified' : row.status === 'verified' ? 'pending' : row.status,
    paymentState: effectiveState,
    amountPaise: row.amount_paise,
    amountFormatted: (row.amount_paise / 100).toFixed(2),
    currency: row.currency,
    donorDisplayName: row.donor_display_name,
    isAnonymous: Boolean(row.is_anonymous),
    campaignTitle: row.campaign_title || 'General Charitable Fund',
    campaignSlug: row.campaign_slug || null,
    paymentGateway: row.payment_gateway,
    gatewayOrderId: row.gateway_order_id,
    gatewayQrId: row.gateway_qr_id || null,
    gatewayPaymentId: isStrictlyVerified ? row.gateway_payment_id : null,
    beneficiaryLabel: 'Verified Foundation Account',
    upiUri,
    qrDataUrl,
    expiresAt: row.qr_expires_at || null,
    utrNumber: row.utr_number || null,
    createdAt: row.created_at,
    verifiedAt: isStrictlyVerified ? row.verified_at : null,
    metaDonateEventId: isStrictlyVerified ? buildDonateEventId(row.receipt_number) : null,
    receipt: receiptSnapshot,
  });
});

donationsRouter.get('/status/:receiptNumber/pdf', async (req, res) => {
  const receiptNumber = String(req.params.receiptNumber || '').trim();
  const token = String(req.query.token || '').trim();

  if (!receiptNumber || !token) {
    res.status(400).json({ error: 'Receipt number and access token are required.' });
    return;
  }

  const row = db
    .prepare(
      `
      SELECT
        d.receipt_number, d.receipt_access_token, d.amount_paise, d.donor_display_name,
        d.status, d.payment_state, d.payment_gateway, d.gateway_order_id, d.gateway_payment_id,
        d.created_at, d.verified_at,
        dn.address AS donor_address,
        c.title AS campaign_title,
        r.snapshot_json
      FROM donations d
      LEFT JOIN donors dn ON dn.id = d.donor_id
      LEFT JOIN campaigns c ON c.id = d.campaign_id
      LEFT JOIN donation_receipts r ON r.donation_id = d.id
      WHERE d.receipt_number = ?
    `
    )
    .get(receiptNumber) as
    | {
        receipt_number: string;
        receipt_access_token: string;
        amount_paise: number;
        donor_display_name: string;
        status: string;
        payment_state: PaymentState;
        payment_gateway: string;
        gateway_order_id: string | null;
        gateway_payment_id: string | null;
        created_at: string;
        verified_at: string | null;
        donor_address: string | null;
        campaign_title: string | null;
        snapshot_json: string | null;
      }
    | undefined;

  if (
    !row ||
    !safeCompareHex(row.receipt_access_token, token) ||
    row.status !== 'verified' ||
    row.payment_state !== 'SUCCESS'
  ) {
    res.status(404).json({ error: 'Verified receipt not found or payment has not been confirmed.' });
    return;
  }

  let paymentMethod = row.payment_gateway;
  let donorAddress = row.donor_address || '';
  if (row.snapshot_json) {
    try {
      const parsed = JSON.parse(row.snapshot_json) as { paymentMethod?: string; donorAddress?: string };
      if (parsed.paymentMethod) paymentMethod = parsed.paymentMethod;
      if (parsed.donorAddress) donorAddress = parsed.donorAddress;
    } catch {
      // ignore
    }
  }

  const info = getCentralFoundationInfo(getAllSettingsMap());
  const pdfBuffer = await generateDonationReceiptPdfBuffer(
    {
      receiptNumber: row.receipt_number,
      donorName: row.donor_display_name,
      donorAddress,
      amountPaise: row.amount_paise,
      campaignTitle: row.campaign_title || 'General Charitable Fund',
      transactionRef: row.gateway_payment_id || row.gateway_order_id || '-',
      paymentMethod,
      donationDate: row.verified_at || row.created_at,
      verificationStatus: 'Verified',
    },
    info
  );

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${row.receipt_number}-receipt.pdf"`);
  res.send(pdfBuffer);
});

// Privacy-safe public receipt verification (never exposes donor PII)
donationsRouter.get('/verify-receipt/:receiptNumber', rateLimit('verify_receipt', 30, 15 * 60 * 1000), (req, res) => {
  const receiptNumber = String(req.params.receiptNumber || '').trim();
  if (!receiptNumber || receiptNumber.length > 60) {
    res.status(400).json({ error: 'Please provide a valid receipt number.' });
    return;
  }

  const row = db
    .prepare(
      `
      SELECT
        d.receipt_number, d.amount_paise, d.currency, d.status, d.payment_state, d.payment_gateway,
        d.created_at, d.verified_at, c.title AS campaign_title
      FROM donations d
      LEFT JOIN campaigns c ON c.id = d.campaign_id
      WHERE UPPER(d.receipt_number) = UPPER(?)
    `
    )
    .get(receiptNumber) as
    | {
        receipt_number: string;
        amount_paise: number;
        currency: string;
        status: string;
        payment_state: PaymentState;
        payment_gateway: string;
        created_at: string;
        verified_at: string | null;
        campaign_title: string | null;
      }
    | undefined;

  if (!row) {
    res.status(404).json({
      valid: false,
      error: 'No verified donation receipt matched that receipt number.',
    });
    return;
  }

  const settings = getPublicSettings();
  if (row.status !== 'verified' || row.payment_state !== 'SUCCESS') {
    res.json({
      valid: false,
      status: row.status,
      paymentState: normalizePaymentState(row.payment_state),
      receiptNumber: row.receipt_number,
      orgName: settings.org_name,
      message: 'This receipt reference is recorded as pending or unverified and cannot be confirmed as completed.',
    });
    return;
  }

  res.json({
    valid: true,
    status: 'verified',
    paymentState: 'SUCCESS',
    orgName: settings.org_name,
    receiptNumber: row.receipt_number,
    donationDate: row.verified_at || row.created_at,
    amountPaise: row.amount_paise,
    currency: row.currency,
    campaignTitle: row.campaign_title || 'General Charitable Fund',
    paymentGateway: row.payment_gateway === 'razorpay' ? 'Online Gateway (Verified)' : 'Verified UPI Record',
  });
});

export async function handleRazorpayWebhook(req: express.Request, res: express.Response): Promise<void> {
  const webhookSecret = String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  if (!webhookSecret) {
    res.status(503).json({ error: 'Webhook secret not configured.' });
    return;
  }

  const sigHeader = String(req.headers['x-razorpay-signature'] || '');
  const rawBody = (req as express.Request & { rawBody?: Buffer }).rawBody;
  if (!rawBody || !sigHeader) {
    res.status(400).json({ error: 'Missing webhook payload or signature.' });
    return;
  }

  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  const signatureValid = safeCompareHex(expected, sigHeader);

  if (!signatureValid) {
    res.status(400).json({ error: 'Invalid webhook signature.' });
    return;
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>;
  } catch {
    res.status(400).json({ error: 'Invalid JSON payload.' });
    return;
  }

  const eventType = String(payload.event || '');
  const eventId = String(
    req.headers['x-razorpay-event-id'] ||
      crypto.createHash('sha256').update(rawBody).digest('hex')
  );

  const webhookLockKey = `webhook:razorpay:${eventId}`;
  const sharedWebhookClaim = await claimSharedDispatchLock({
    key: webhookLockKey,
    eventName: eventType,
  });

  if (!sharedWebhookClaim.acquired) {
    res.json({ ok: true, idempotent: true });
    return;
  }

  let localWebhookClaimed = false;
  try {
    const claimLocal = db.transaction(() => {
      db.prepare(
        `
        INSERT OR IGNORE INTO payment_webhook_events (gateway, event_id, event_type, payload_json, signature_valid, processed)
        VALUES ('razorpay', ?, ?, ?, 1, 0)
      `
      ).run(eventId, eventType, rawBody.toString('utf8'));

      const upd = db
        .prepare(
          "UPDATE payment_webhook_events SET processed = 2 WHERE gateway = 'razorpay' AND event_id = ? AND processed = 0"
        )
        .run(eventId);
      return upd.changes === 1;
    })();

    if (!claimLocal) {
      const existingEvent = db
        .prepare("SELECT processed FROM payment_webhook_events WHERE gateway = 'razorpay' AND event_id = ?")
        .get(eventId) as { processed: number } | undefined;
      if (existingEvent?.processed === 1) {
        await finalizeSharedDispatchLock({
          key: webhookLockKey,
          claimToken: sharedWebhookClaim.claimToken,
          etag: sharedWebhookClaim.etag,
          status: 'processed',
          eventName: eventType,
        });
      }
      res.json({ ok: true, idempotent: true });
      return;
    }

    localWebhookClaimed = true;

    const payloadSection = payload.payload as
      | {
          payment?: { entity?: RazorpayPaymentEntity };
          order?: { entity?: { id?: string; amount_paid?: number; currency?: string; status?: string } };
          qr_code?: { entity?: { id?: string; notes?: Record<string, string> } };
          refund?: { entity?: { payment_id?: string; id?: string } };
        }
      | undefined;

    const paymentEntity = payloadSection?.payment?.entity;
    const orderEntity = payloadSection?.order?.entity;
    const qrEntity = payloadSection?.qr_code?.entity;
    const qrId = String(qrEntity?.id || '');
    const orderId = String(paymentEntity?.order_id || orderEntity?.id || qrEntity?.notes?.order_id || '');
    const paymentId = String(paymentEntity?.id || payloadSection?.refund?.entity?.payment_id || '');
    const method = String(paymentEntity?.method || (qrId ? 'UPI QR' : 'Online Payment'));

    let handledCleanly = true;

    if (
      (eventType === 'payment.captured' || eventType === 'order.paid' || eventType === 'qr_code.credited') &&
      (orderId || qrId) &&
      paymentId
    ) {
      const { keyId, keySecret, configured } = getRazorpayCredentials();
      let entityToValidate: RazorpayPaymentEntity | undefined = paymentEntity;

      if (configured) {
        const apiRes = await fetchRazorpayPayment(paymentId, keyId, keySecret);
        if (apiRes.ok && apiRes.payment) {
          entityToValidate = apiRes.payment;
        }
      }

      if (entityToValidate) {
        const expectedRow = (
          qrId
            ? db
                .prepare('SELECT amount_paise, currency, gateway_order_id FROM donations WHERE gateway_order_id = ? OR gateway_qr_id = ?')
                .get(orderId, qrId)
            : db
                .prepare('SELECT amount_paise, currency, gateway_order_id FROM donations WHERE gateway_order_id = ?')
                .get(orderId)
        ) as { amount_paise: number; currency: string; gateway_order_id: string } | undefined;

        if (expectedRow) {
          const match = validateGatewayPaymentMatch({
            entity: entityToValidate,
            expectedOrderId: entityToValidate.order_id ? expectedRow.gateway_order_id : undefined,
            expectedAmountPaise: expectedRow.amount_paise,
            expectedCurrency: expectedRow.currency,
          });
          if (match.ok && match.captured) {
            const verified = applyVerifiedPayment({
              orderId: expectedRow.gateway_order_id,
              paymentId,
              signature: sigHeader,
              method,
              verifiedVia: `webhook:${eventType}`,
              rawPayload: payload,
              expectedAmountPaise: Number(entityToValidate.amount),
              expectedCurrency: String(entityToValidate.currency || 'INR'),
              qrId: qrId || undefined,
            });
            if (verified && verified.status === 'verified' && verified.paymentState === 'SUCCESS') {
              await dispatchMetaDonateForDonation(verified.donationId);
            }
          }
        } else {
          // If this serverless instance has no matching local donation row, do not lock out retries
          handledCleanly = false;
        }
      }
    } else if (eventType === 'payment.failed' && orderId) {
      applyTerminalNonSuccessState({
        orderId,
        targetState: 'FAILED',
        paymentId,
        reason: String(paymentEntity?.error_description || 'Webhook payment failure'),
        verifiedVia: `webhook:${eventType}`,
        rawPayload: payload,
      });
    } else if ((eventType === 'refund.processed' || eventType === 'payment.refunded') && (orderId || paymentId)) {
      applyRefundedPayment({
        orderId,
        paymentId,
        reason: `Refund processed via webhook (${eventType})`,
        verifiedVia: `webhook:${eventType}`,
        rawPayload: payload,
      });
    }

    db.prepare("UPDATE payment_webhook_events SET processed = ? WHERE gateway = 'razorpay' AND event_id = ?").run(
      handledCleanly ? 1 : 0,
      eventId
    );

    await finalizeSharedDispatchLock({
      key: webhookLockKey,
      claimToken: sharedWebhookClaim.claimToken,
      etag: sharedWebhookClaim.etag,
      status: handledCleanly ? 'processed' : 'failed',
      eventName: eventType,
    });

    res.json({ ok: true });
  } catch (err) {
    if (localWebhookClaimed) {
      try {
        db.prepare("UPDATE payment_webhook_events SET processed = 0 WHERE gateway = 'razorpay' AND event_id = ? AND processed = 2").run(
          eventId
        );
      } catch {
        // ignore
      }
    }
    await finalizeSharedDispatchLock({
      key: webhookLockKey,
      claimToken: sharedWebhookClaim.claimToken,
      etag: sharedWebhookClaim.etag,
      status: 'failed',
      eventName: eventType,
      lastError: err instanceof Error ? err.message.slice(0, 300) : 'Webhook processing error',
    }).catch(() => undefined);
    console.error('Razorpay webhook error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({ error: 'Webhook processing failed.' });
  }
}
