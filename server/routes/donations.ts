import crypto from 'crypto';
import express from 'express';
import { db } from '../db.ts';
import { getCentralFoundationInfo } from '../docsCatalog.ts';
import { generateDonationReceiptPdfBuffer } from '../pdfGenerator.ts';
import { getAllSettingsMap, getPublicSettings } from '../queries.ts';
import { isValidEmail, isValidPhone, rateLimit, safeCompareHex } from '../security.ts';

export const donationsRouter = express.Router();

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

donationsRouter.post('/create-order', rateLimit('donation_order', 25, 15 * 60 * 1000), async (req, res) => {
  try {
    const campaignIdRaw = req.body?.campaignId;
    const campaignId = campaignIdRaw ? Number(campaignIdRaw) : null;
    const amountRupees = Number(req.body?.amountRupees);
    const fullName = String(req.body?.fullName || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const address = String(req.body?.address || '').trim();
    const pan = String(req.body?.pan || '').trim().toUpperCase();
    const message = String(req.body?.message || '').trim().slice(0, 500);
    const isAnonymous = Boolean(req.body?.isAnonymous);

    if (!Number.isFinite(amountRupees) || amountRupees < 10 || amountRupees > 10000000) {
      res.status(400).json({ error: 'Donation amount must be between ₹10 and ₹1,00,00,000.' });
      return;
    }

    const amountPaise = Math.round(amountRupees * 100);
    if (!Number.isSafeInteger(amountPaise) || amountPaise < 1000) {
      res.status(400).json({ error: 'Invalid donation amount.' });
      return;
    }

    if (fullName.length < 2 || fullName.length > 120) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (!isValidPhone(phone)) {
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

    const receiptNumber = generateReceiptNumber();
    const accessToken = crypto.randomBytes(24).toString('hex');
    const razorpayKeyId = process.env.RAZORPAY_KEY_ID || '';
    const razorpaySecret = process.env.RAZORPAY_KEY_SECRET || '';
    const useRazorpay = Boolean(razorpayKeyId && razorpaySecret);

    let gatewayOrderId = '';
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
        res.status(502).json({
          error: 'Unable to initialise payment order with the payment gateway. Please try again.',
        });
        return;
      }
      gatewayOrderId = rzpBody.id;
      rawOrderResponse = rzpBody;
    } else {
      gatewayOrderId = `order_sandbox_${crypto.randomBytes(8).toString('hex')}`;
      rawOrderResponse = {
        id: gatewayOrderId,
        entity: 'order',
        amount: amountPaise,
        currency: 'INR',
        receipt: receiptNumber,
        mode: 'sandbox_test_unconfigured',
      };
    }

    const createTx = db.transaction(() => {
      const existingDonor = db.prepare('SELECT id FROM donors WHERE email = ?').get(email) as
        | { id: number }
        | undefined;

      let donorId: number;
      if (existingDonor) {
        donorId = existingDonor.id;
        db.prepare(
          `
          UPDATE donors
          SET full_name = ?, phone = ?, address = COALESCE(NULLIF(?, ''), address),
              pan = COALESCE(NULLIF(?, ''), pan), updated_at = datetime('now')
          WHERE id = ?
        `
        ).run(fullName, phone, address, pan, donorId);
      } else {
        const donorInfo = db
          .prepare(
            `
            INSERT INTO donors (full_name, email, phone, address, pan, anonymous_default)
            VALUES (?, ?, ?, ?, ?, ?)
          `
          )
          .run(fullName, email, phone, address, pan, isAnonymous ? 1 : 0);
        donorId = Number(donorInfo.lastInsertRowid);
      }

      const donationInfo = db
        .prepare(
          `
          INSERT INTO donations (
            receipt_number, receipt_access_token, donor_id, campaign_id,
            amount_paise, currency, donor_display_name, is_anonymous,
            message, status, payment_gateway, gateway_order_id
          )
          VALUES (?, ?, ?, ?, ?, 'INR', ?, ?, ?, 'pending', ?, ?)
        `
        )
        .run(
          receiptNumber,
          accessToken,
          donorId,
          campaignId,
          amountPaise,
          fullName,
          isAnonymous ? 1 : 0,
          message,
          useRazorpay ? 'razorpay' : 'sandbox',
          gatewayOrderId
        );

      const donationId = Number(donationInfo.lastInsertRowid);

      db.prepare(
        `
        INSERT INTO payment_orders (donation_id, gateway, gateway_order_id, amount_paise, currency, status, receipt_ref, raw_response_json)
        VALUES (?, ?, ?, ?, 'INR', 'created', ?, ?)
      `
      ).run(
        donationId,
        useRazorpay ? 'razorpay' : 'sandbox',
        gatewayOrderId,
        amountPaise,
        receiptNumber,
        JSON.stringify(rawOrderResponse)
      );

      return { donationId, donorId };
    });

    const { donationId } = createTx();

    res.status(201).json({
      mode: useRazorpay ? 'razorpay' : 'sandbox',
      keyId: useRazorpay ? razorpayKeyId : null,
      orderId: gatewayOrderId,
      donationId,
      receiptNumber,
      accessToken,
      amountPaise,
      currency: 'INR',
      campaignTitle: campaign?.title || 'General Charitable Fund',
      donorPrefill: {
        name: fullName,
        email,
        contact: phone,
      },
    });
  } catch (err) {
    console.error('Create order error:', err);
    res.status(500).json({ error: 'Unable to create donation order.' });
  }
});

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
  payment_gateway: string;
  gateway_order_id: string | null;
  gateway_payment_id: string | null;
  created_at: string;
  verified_at: string | null;
  campaign_title: string | null;
}

export function applyVerifiedPayment(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  method: string;
  verifiedVia: string;
  rawPayload: Record<string, unknown>;
}): { status: string; receiptNumber: string; accessToken: string } | null {
  return db.transaction(() => {
    const donation = db
      .prepare(
        `
        SELECT d.*, c.title AS campaign_title
        FROM donations d
        LEFT JOIN campaigns c ON c.id = d.campaign_id
        WHERE d.gateway_order_id = ?
      `
      )
      .get(params.orderId) as DonationJoinRow | undefined;

    if (!donation) return null;

    // Idempotency: do not re-process already verified donations
    if (donation.status === 'verified') {
      return {
        status: 'verified',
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
      SET status = 'verified',
          gateway_payment_id = ?,
          verified_at = datetime('now')
      WHERE id = ? AND status != 'verified'
    `
    ).run(params.paymentId, donation.id);

    db.prepare("UPDATE payment_orders SET status = 'paid' WHERE gateway_order_id = ?").run(params.orderId);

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

    const settings = getPublicSettings();
    const snapshot = {
      orgName: settings.org_name,
      receiptNumber: donation.receipt_number,
      donationDate: new Date().toISOString(),
      donorName: donation.donor_display_name,
      isAnonymous: Boolean(donation.is_anonymous),
      amountPaise: donation.amount_paise,
      currency: donation.currency,
      campaignTitle: donation.campaign_title || 'General Charitable Fund',
      transactionRef: params.paymentId,
      orderRef: params.orderId,
      paymentMethod: params.method || 'Online Payment',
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

    return {
      status: 'verified',
      receiptNumber: donation.receipt_number,
      accessToken: donation.receipt_access_token,
    };
  })();
}

export function applyFailedPayment(params: {
  orderId: string;
  paymentId: string;
  reason: string;
  verifiedVia: string;
  rawPayload: Record<string, unknown>;
}): { status: string; receiptNumber: string; accessToken: string } | null {
  return db.transaction(() => {
    const donation = db
      .prepare('SELECT * FROM donations WHERE gateway_order_id = ?')
      .get(params.orderId) as DonationJoinRow | undefined;
    if (!donation) return null;

    if (donation.status === 'verified') {
      return {
        status: 'verified',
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
          gateway_payment_id = COALESCE(NULLIF(?, ''), gateway_payment_id)
      WHERE id = ? AND status = 'pending'
    `
    ).run(params.paymentId, donation.id);

    db.prepare("UPDATE payment_orders SET status = 'failed' WHERE gateway_order_id = ? AND status != 'paid'").run(
      params.orderId
    );

    db.prepare(
      `
      INSERT INTO payment_transactions (
        donation_id, payment_order_id, gateway_payment_id, gateway_signature,
        method, amount_paise, status, verified_via, raw_payload_json
      )
      VALUES (?, ?, ?, '', ?, ?, 'failed', ?, ?)
    `
    ).run(
      donation.id,
      orderRow?.id ?? null,
      params.paymentId || `fail_${Date.now()}`,
      params.reason || 'Gateway failure',
      donation.amount_paise,
      params.verifiedVia,
      JSON.stringify(params.rawPayload)
    );

    return {
      status: 'failed',
      receiptNumber: donation.receipt_number,
      accessToken: donation.receipt_access_token,
    };
  })();
}

donationsRouter.post('/verify', rateLimit('donation_verify', 40, 15 * 60 * 1000), (req, res) => {
  const orderId = String(req.body?.orderId || '').trim();
  const paymentId = String(req.body?.paymentId || '').trim();
  const signature = String(req.body?.signature || '').trim();
  const accessToken = String(req.body?.accessToken || '').trim();
  const sandboxOutcome = String(req.body?.sandboxOutcome || '').trim();
  const method = String(req.body?.method || 'UPI / Online').trim();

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

  const razorpaySecret = process.env.RAZORPAY_KEY_SECRET || '';
  const isRazorpayConfigured = Boolean(process.env.RAZORPAY_KEY_ID && razorpaySecret);

  if (isRazorpayConfigured) {
    if (sandboxOutcome === 'failed') {
      const result = applyFailedPayment({
        orderId,
        paymentId: paymentId || 'cancelled',
        reason: 'Payment cancelled or failed at gateway',
        verifiedVia: 'checkout_failure',
        rawPayload: { orderId, paymentId },
      });
      res.json(result);
      return;
    }

    if (!paymentId || !signature) {
      res.status(400).json({ error: 'Missing payment gateway signature parameters.' });
      return;
    }

    const expectedSig = crypto
      .createHmac('sha256', razorpaySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    if (!safeCompareHex(expectedSig, signature)) {
      applyFailedPayment({
        orderId,
        paymentId,
        reason: 'Invalid payment signature',
        verifiedVia: 'signature_mismatch',
        rawPayload: { orderId, paymentId },
      });
      res.status(400).json({ error: 'Payment signature verification failed.' });
      return;
    }

    const result = applyVerifiedPayment({
      orderId,
      paymentId,
      signature,
      method,
      verifiedVia: 'razorpay_checkout_hmac',
      rawPayload: { orderId, paymentId },
    });
    res.json(result);
    return;
  }

  // Authorised Sandbox Simulator Mode when Razorpay credentials are not yet configured
  if (donation.payment_gateway !== 'sandbox') {
    res.status(400).json({ error: 'Gateway mismatch for sandbox verification.' });
    return;
  }

  if (sandboxOutcome === 'failed') {
    const result = applyFailedPayment({
      orderId,
      paymentId: `pay_sim_fail_${crypto.randomBytes(5).toString('hex')}`,
      reason: 'Simulated gateway decline',
      verifiedVia: 'sandbox_simulator',
      rawPayload: { sandboxOutcome: 'failed' },
    });
    res.json(result);
    return;
  }

  if (sandboxOutcome === 'pending') {
    res.json({
      status: 'pending',
      receiptNumber: donation.receipt_number,
      accessToken: donation.receipt_access_token,
    });
    return;
  }

  if (sandboxOutcome === 'success') {
    const simPaymentId = `pay_sim_${crypto.randomBytes(6).toString('hex')}`;
    const simSig = crypto
      .createHmac('sha256', donation.receipt_access_token)
      .update(`${orderId}|${simPaymentId}`)
      .digest('hex');

    const result = applyVerifiedPayment({
      orderId,
      paymentId: simPaymentId,
      signature: simSig,
      method: method || 'Sandbox Test Simulation',
      verifiedVia: 'sandbox_simulator',
      rawPayload: { sandboxOutcome: 'success', simulated: true },
    });
    res.json(result);
    return;
  }

  res.status(400).json({ error: 'Specify a valid sandbox verification outcome.' });
});

donationsRouter.get('/status/:receiptNumber', (req, res) => {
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
        d.id, d.receipt_number, d.receipt_access_token, d.amount_paise, d.currency,
        d.donor_display_name, d.is_anonymous, d.status, d.payment_gateway,
        d.gateway_order_id, d.gateway_payment_id, d.created_at, d.verified_at,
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
        payment_gateway: string;
        gateway_order_id: string | null;
        gateway_payment_id: string | null;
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

  let receiptSnapshot: Record<string, unknown> | null = null;
  if (row.snapshot_json && row.status === 'verified') {
    try {
      receiptSnapshot = JSON.parse(row.snapshot_json) as Record<string, unknown>;
    } catch {
      receiptSnapshot = null;
    }
  }

  res.json({
    receiptNumber: row.receipt_number,
    status: row.status,
    amountPaise: row.amount_paise,
    currency: row.currency,
    donorDisplayName: row.donor_display_name,
    isAnonymous: Boolean(row.is_anonymous),
    campaignTitle: row.campaign_title || 'General Charitable Fund',
    campaignSlug: row.campaign_slug || null,
    paymentGateway: row.payment_gateway,
    gatewayOrderId: row.gateway_order_id,
    gatewayPaymentId: row.gateway_payment_id,
    createdAt: row.created_at,
    verifiedAt: row.verified_at,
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
        d.status, d.payment_gateway, d.gateway_order_id, d.gateway_payment_id,
        d.created_at, d.verified_at,
        c.title AS campaign_title,
        r.snapshot_json
      FROM donations d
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
        payment_gateway: string;
        gateway_order_id: string | null;
        gateway_payment_id: string | null;
        created_at: string;
        verified_at: string | null;
        campaign_title: string | null;
        snapshot_json: string | null;
      }
    | undefined;

  if (!row || !safeCompareHex(row.receipt_access_token, token) || row.status !== 'verified') {
    res.status(404).json({ error: 'Verified receipt not found or invalid token.' });
    return;
  }

  let paymentMethod = row.payment_gateway;
  if (row.snapshot_json) {
    try {
      const parsed = JSON.parse(row.snapshot_json) as { paymentMethod?: string };
      if (parsed.paymentMethod) paymentMethod = parsed.paymentMethod;
    } catch {
      // ignore
    }
  }

  const info = getCentralFoundationInfo(getAllSettingsMap());
  const pdfBuffer = await generateDonationReceiptPdfBuffer(
    {
      receiptNumber: row.receipt_number,
      donorName: row.donor_display_name,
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

export function handleRazorpayWebhook(req: express.Request, res: express.Response): void {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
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
  const eventId = String(req.headers['x-razorpay-event-id'] || payload.created_at || crypto.createHash('sha256').update(rawBody).digest('hex'));

  // Idempotency guard via UNIQUE(gateway, event_id)
  const existingEvent = db
    .prepare("SELECT id, processed FROM payment_webhook_events WHERE gateway = 'razorpay' AND event_id = ?")
    .get(eventId) as { id: number; processed: number } | undefined;

  if (existingEvent && existingEvent.processed === 1) {
    res.json({ ok: true, idempotent: true });
    return;
  }

  if (!existingEvent) {
    db.prepare(
      `
      INSERT INTO payment_webhook_events (gateway, event_id, event_type, payload_json, signature_valid, processed)
      VALUES ('razorpay', ?, ?, ?, 1, 0)
    `
    ).run(eventId, eventType, rawBody.toString('utf8'));
  }

  const paymentEntity = (payload.payload as Record<string, { entity?: Record<string, unknown> }> | undefined)?.payment?.entity;
  const orderId = String(paymentEntity?.order_id || '');
  const paymentId = String(paymentEntity?.id || '');
  const method = String(paymentEntity?.method || 'Online Payment');

  if ((eventType === 'payment.captured' || eventType === 'order.paid') && orderId && paymentId) {
    applyVerifiedPayment({
      orderId,
      paymentId,
      signature: sigHeader,
      method,
      verifiedVia: `webhook:${eventType}`,
      rawPayload: payload,
    });
  } else if (eventType === 'payment.failed' && orderId) {
    applyFailedPayment({
      orderId,
      paymentId,
      reason: String(paymentEntity?.error_description || 'Webhook payment failure'),
      verifiedVia: `webhook:${eventType}`,
      rawPayload: payload,
    });
  }

  db.prepare("UPDATE payment_webhook_events SET processed = 1 WHERE gateway = 'razorpay' AND event_id = ?").run(eventId);

  res.json({ ok: true });
}
