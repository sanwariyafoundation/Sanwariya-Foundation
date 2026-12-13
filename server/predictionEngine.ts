import { db } from './db.ts';

export const PREDICTION_MODEL_VERSION = 'sf_logit_v1_baseline';

export const READINESS_THRESHOLDS = {
  minLabeledTotal: 30,
  minPositives: 5,
  minNegatives: 5,
};

export interface HistoricalReadinessAudit {
  totalDonations: number;
  verifiedCount: number;
  failedCancelledExpiredCount: number;
  pendingUncertainCount: number;
  refundedCount: number;
  withValidTimestamps: number;
  withBehaviouralEvents: number;
  trainableLabeledCount: number;
  excludedCount: number;
  exclusionReasons: {
    pendingOrUncertainOutcome: number;
    refundedAfterSuccess: number;
    missingTimestampOrInvalidAmount: number;
  };
  minimumRequired: {
    labeledTotal: number;
    minPositives: number;
    minNegatives: number;
  };
  isReadyForPrediction: boolean;
  readinessStatus: 'READY' | 'INSUFFICIENT_DATA';
  readinessMessage: string;
}

export interface ValidationMetrics {
  trainCount: number;
  validationCount: number;
  validationPositiveCount: number;
  validationNegativeCount: number;
  baselinePositiveRate: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  falsePositiveRate: number;
  brierScore: number;
  topFeatureWeights: Array<{
    feature: string;
    label: string;
    weight: number;
    direction: 'positive' | 'negative' | 'neutral';
  }>;
}

export interface ScoredSessionPrediction {
  donationSessionId: string;
  readinessStatus: 'READY' | 'INSUFFICIENT_DATA';
  estimatedProbability: number | null;
  likelihoodBand: 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT_DATA';
  evidenceQuality: 'strong' | 'moderate' | 'sparse' | 'insufficient';
  topFactors: string[];
  modelVersion: string;
}

export interface PredictionOverviewResult {
  audit: HistoricalReadinessAudit;
  validationMetrics: ValidationMetrics | null;
  recentPredictionsCount: number;
  note: string;
}

function parseSqlIsoMs(raw: string | null | undefined): number {
  if (!raw) return NaN;
  const s = String(raw).trim();
  if (!s) return NaN;
  const norm = s.includes('T') ? s : s.replace(' ', 'T') + 'Z';
  return Date.parse(norm);
}

/**
 * Step 1: Audits historical donations and behavioural sessions honestly before any predictive scoring.
 * Never counts pending/uncertain sessions as negatives or positives.
 */
export function auditHistoricalDonationReadiness(): HistoricalReadinessAudit {
  const donations = db
    .prepare(
      `
      SELECT d.id, d.receipt_number, d.amount_paise, d.status, d.payment_state, d.created_at,
             bs.donation_session_id AS has_beh_row,
             bs.visible_intervals_count, bs.qr_open_count, bs.foreground_qr_ms
      FROM donations d
      LEFT JOIN donation_behaviour_sessions bs ON bs.donation_id = d.id OR bs.donation_session_id = d.receipt_number
    `
    )
    .all() as Array<{
    id: number;
    receipt_number: string;
    amount_paise: number;
    status: string;
    payment_state: string;
    created_at: string;
    has_beh_row: string | null;
    visible_intervals_count: number | null;
    qr_open_count: number | null;
    foreground_qr_ms: number | null;
  }>;

  let verifiedCount = 0;
  let failedCancelledExpiredCount = 0;
  let pendingUncertainCount = 0;
  let refundedCount = 0;
  let withValidTimestamps = 0;
  let withBehaviouralEvents = 0;
  let missingTimestampOrInvalidAmount = 0;
  let trainableLabeledCount = 0;

  for (const d of donations) {
    const validTs = Number.isFinite(parseSqlIsoMs(d.created_at));
    const validAmount = Number.isFinite(d.amount_paise) && d.amount_paise >= 2200;
    if (validTs) withValidTimestamps += 1;

    const hasBeh =
      Boolean(d.has_beh_row) &&
      ((d.qr_open_count || 0) > 0 ||
        (d.visible_intervals_count || 0) > 0 ||
        (d.foreground_qr_ms || 0) > 0);
    if (hasBeh) withBehaviouralEvents += 1;

    const isVerified = d.status === 'verified' && d.payment_state === 'SUCCESS';
    const isTerminalNeg =
      !isVerified &&
      (d.status === 'failed' ||
        d.payment_state === 'FAILED' ||
        d.payment_state === 'CANCELLED' ||
        d.payment_state === 'EXPIRED');
    const isRefunded = d.status === 'refunded' || d.payment_state === 'REFUNDED';

    if (isVerified) {
      verifiedCount += 1;
      if (validTs && validAmount) trainableLabeledCount += 1;
      else missingTimestampOrInvalidAmount += 1;
    } else if (isTerminalNeg) {
      failedCancelledExpiredCount += 1;
      if (validTs && validAmount) trainableLabeledCount += 1;
      else missingTimestampOrInvalidAmount += 1;
    } else if (isRefunded) {
      refundedCount += 1;
    } else {
      pendingUncertainCount += 1;
    }
  }

  // Also inspect abandoned/expired behaviour sessions that don't have a financial SUCCESS
  const extraBehOnlyExpired = db
    .prepare(
      `
      SELECT COUNT(*) AS cnt
      FROM donation_behaviour_sessions bs
      WHERE bs.donation_id IS NULL
        AND bs.behavioural_state IN ('EXPIRED', 'ABANDONED', 'REJECTED')
    `
    )
    .get() as { cnt: number };

  const totalNegatives = failedCancelledExpiredCount + Number(extraBehOnlyExpired?.cnt || 0);
  const effectiveLabeledTotal = verifiedCount + totalNegatives - missingTimestampOrInvalidAmount;

  const isReadyForPrediction =
    effectiveLabeledTotal >= READINESS_THRESHOLDS.minLabeledTotal &&
    verifiedCount >= READINESS_THRESHOLDS.minPositives &&
    totalNegatives >= READINESS_THRESHOLDS.minNegatives;

  const readinessStatus: 'READY' | 'INSUFFICIENT_DATA' = isReadyForPrediction
    ? 'READY'
    : 'INSUFFICIENT_DATA';

  const readinessMessage = isReadyForPrediction
    ? `Historical dataset satisfies minimum readiness criteria (${effectiveLabeledTotal} terminal labeled sessions: ${verifiedCount} verified, ${totalNegatives} non-verified terminal).`
    : `INSUFFICIENT DATA FOR RELIABLE PREDICTION — Recorded dataset has ${donations.length} donation record(s) (${verifiedCount} verified, ${totalNegatives} terminal failed/cancelled/expired, ${pendingUncertainCount} pending/uncertain). At least ${READINESS_THRESHOLDS.minLabeledTotal} labeled terminal outcomes with ${READINESS_THRESHOLDS.minPositives}+ verified and ${READINESS_THRESHOLDS.minNegatives}+ failed/cancelled/expired sessions are required before probability scoring can be validated.`;

  return {
    totalDonations: donations.length,
    verifiedCount,
    failedCancelledExpiredCount: totalNegatives,
    pendingUncertainCount,
    refundedCount,
    withValidTimestamps,
    withBehaviouralEvents,
    trainableLabeledCount: Math.max(0, effectiveLabeledTotal),
    excludedCount: pendingUncertainCount + refundedCount + missingTimestampOrInvalidAmount,
    exclusionReasons: {
      pendingOrUncertainOutcome: pendingUncertainCount,
      refundedAfterSuccess: refundedCount,
      missingTimestampOrInvalidAmount,
    },
    minimumRequired: {
      labeledTotal: READINESS_THRESHOLDS.minLabeledTotal,
      minPositives: READINESS_THRESHOLDS.minPositives,
      minNegatives: READINESS_THRESHOLDS.minNegatives,
    },
    isReadyForPrediction,
    readinessStatus,
    readinessMessage,
  };
}

interface FeatureRow {
  donationSessionId: string;
  createdAtMs: number;
  label: 0 | 1 | null;
  fgSeconds: number;
  qrReturnCount: number;
  qrDownloadOrCopy: number;
  instructionsOpened: number;
  utrSubmitted: number;
  isReturningVisitor: number;
  isMobile: number;
  amountLogBucket: number;
  isMetaTraffic: number;
}

const FEATURE_LABELS: Array<{ key: keyof Omit<FeatureRow, 'donationSessionId' | 'createdAtMs' | 'label'>; label: string }> = [
  { key: 'fgSeconds', label: 'QR foreground dwell duration' },
  { key: 'qrReturnCount', label: 'Returned to QR after UPI app switch' },
  { key: 'qrDownloadOrCopy', label: 'Downloaded or copied QR/UPI details' },
  { key: 'instructionsOpened', label: 'Opened payment/UTR instructions' },
  { key: 'utrSubmitted', label: 'Submitted 12-digit UTR reference' },
  { key: 'isReturningVisitor', label: 'Returning site visitor' },
  { key: 'isMobile', label: 'Mobile device donor' },
  { key: 'amountLogBucket', label: 'Higher donation amount tier' },
  { key: 'isMetaTraffic', label: 'Meta ad / social referral session' },
];

function extractFeatureVector(row: FeatureRow): number[] {
  return [
    Math.min(1, row.fgSeconds / 45),
    Math.min(1, row.qrReturnCount),
    Math.min(1, row.qrDownloadOrCopy),
    Math.min(1, row.instructionsOpened),
    row.utrSubmitted,
    row.isReturningVisitor,
    row.isMobile,
    row.amountLogBucket,
    row.isMetaTraffic,
  ];
}

function sigmoid(z: number): number {
  if (z > 30) return 1;
  if (z < -30) return 0;
  return 1 / (1 + Math.exp(-z));
}

function loadFeatureRows(): FeatureRow[] {
  const rows = db
    .prepare(
      `
      SELECT
        COALESCE(bs.donation_session_id, d.receipt_number) AS session_ref,
        COALESCE(d.created_at, bs.created_at) AS created_at,
        d.status AS d_status,
        d.payment_state AS d_state,
        bs.behavioural_state AS b_state,
        COALESCE(bs.foreground_qr_ms, 0) AS foreground_qr_ms,
        COALESCE(bs.qr_return_count, 0) AS qr_return_count,
        COALESCE(bs.qr_download_count, 0) + COALESCE(bs.qr_copy_count, 0) AS dl_copy,
        COALESCE(bs.instructions_open_count, 0) AS instr_cnt,
        CASE WHEN bs.utr_submitted_at != '' OR COALESCE(d.utr_number, '') != '' THEN 1 ELSE 0 END AS has_utr,
        COALESCE(s.is_returning, 0) AS is_returning,
        COALESCE(bs.device_category, s.device_category, 'unknown') AS device_cat,
        COALESCE(d.amount_paise, bs.amount_paise, 0) AS amount_paise,
        COALESCE(bs.attribution_source, s.referrer_category, 'direct') AS attr_src
      FROM donations d
      LEFT JOIN donation_behaviour_sessions bs ON bs.donation_id = d.id OR bs.donation_session_id = d.receipt_number
      LEFT JOIN analytics_sessions s ON s.session_id = bs.session_id
      ORDER BY COALESCE(d.created_at, bs.created_at) ASC, d.id ASC
    `
    )
    .all() as Array<{
    session_ref: string;
    created_at: string;
    d_status: string;
    d_state: string;
    b_state: string | null;
    foreground_qr_ms: number;
    qr_return_count: number;
    dl_copy: number;
    instr_cnt: number;
    has_utr: number;
    is_returning: number;
    device_cat: string;
    amount_paise: number;
    attr_src: string;
  }>;

  return rows.map((r) => {
    let label: 0 | 1 | null = null;
    if (r.d_status === 'verified' && r.d_state === 'SUCCESS') {
      label = 1;
    } else if (
      r.d_status === 'failed' ||
      r.d_state === 'FAILED' ||
      r.d_state === 'CANCELLED' ||
      r.d_state === 'EXPIRED'
    ) {
      label = 0;
    }

    const rupees = Math.max(22, (r.amount_paise || 0) / 100);
    const amountLogBucket = Math.min(1, Math.max(0, (Math.log10(rupees) - Math.log10(22)) / 2.5));

    return {
      donationSessionId: r.session_ref,
      createdAtMs: parseSqlIsoMs(r.created_at) || 0,
      label,
      fgSeconds: (r.foreground_qr_ms || 0) / 1000,
      qrReturnCount: r.qr_return_count || 0,
      qrDownloadOrCopy: r.dl_copy || 0,
      instructionsOpened: r.instr_cnt || 0,
      utrSubmitted: r.has_utr ? 1 : 0,
      isReturningVisitor: r.is_returning ? 1 : 0,
      isMobile: r.device_cat === 'mobile' ? 1 : 0,
      amountLogBucket,
      isMetaTraffic: r.attr_src === 'meta_social' ? 1 : 0,
    };
  });
}

function trainRegularizedLogisticRegression(
  trainSamples: Array<{ x: number[]; y: 0 | 1 }>
): { bias: number; weights: number[] } {
  const numFeatures = FEATURE_LABELS.length;
  const weights = new Array<number>(numFeatures).fill(0);
  const posCount = trainSamples.filter((s) => s.y === 1).length;
  const baseRate = Math.min(0.95, Math.max(0.05, posCount / Math.max(1, trainSamples.length)));
  let bias = Math.log(baseRate / (1 - baseRate));

  const lr = 0.25;
  const l2 = 0.35;
  const epochs = 180;

  for (let epoch = 0; epoch < epochs; epoch++) {
    let gradBias = 0;
    const gradW = new Array<number>(numFeatures).fill(0);

    for (const sample of trainSamples) {
      let z = bias;
      for (let j = 0; j < numFeatures; j++) {
        z += weights[j] * sample.x[j];
      }
      const p = sigmoid(z);
      const err = p - sample.y;
      gradBias += err;
      for (let j = 0; j < numFeatures; j++) {
        gradW[j] += err * sample.x[j];
      }
    }

    const n = trainSamples.length;
    bias -= (lr * gradBias) / n;
    for (let j = 0; j < numFeatures; j++) {
      weights[j] -= lr * (gradW[j] / n + (l2 * weights[j]) / n);
    }
  }

  return { bias, weights };
}

/**
 * Evaluates historical readiness, trains chronologically ONLY if ready, validates on holdout set,
 * and persists predictions for behaviour sessions without modifying any financial status.
 */
export function evaluateAndScoreBehaviourSessions(): PredictionOverviewResult {
  const audit = auditHistoricalDonationReadiness();
  const allRows = loadFeatureRows();

  // Also pick up pure behaviour sessions not yet in feature rows (if any)
  const behOnlyRows = db
    .prepare(
      `
      SELECT bs.donation_session_id, bs.created_at, bs.behavioural_state
      FROM donation_behaviour_sessions bs
      WHERE bs.donation_id IS NULL
    `
    )
    .all() as Array<{ donation_session_id: string; created_at: string; behavioural_state: string }>;

  if (!audit.isReadyForPrediction) {
    // Persist honest INSUFFICIENT_DATA records so UI never displays fabricated probabilities
    const upsertInsuff = db.prepare(
      `
      INSERT INTO donation_behaviour_predictions (
        donation_session_id, model_version, readiness_status, estimated_probability,
        likelihood_band, evidence_quality, top_factors_json, predicted_at
      )
      VALUES (?, ?, 'INSUFFICIENT_DATA', NULL, 'INSUFFICIENT_DATA', 'insufficient', ?, datetime('now'))
      ON CONFLICT(donation_session_id) DO UPDATE SET
        model_version = excluded.model_version,
        readiness_status = 'INSUFFICIENT_DATA',
        estimated_probability = NULL,
        likelihood_band = 'INSUFFICIENT_DATA',
        evidence_quality = 'insufficient',
        top_factors_json = excluded.top_factors_json,
        predicted_at = datetime('now')
    `
    );

    const factorsJson = JSON.stringify([
      'INSUFFICIENT DATA FOR RELIABLE PREDICTION',
      `Recorded terminal samples: ${audit.trainableLabeledCount} / ${audit.minimumRequired.labeledTotal} minimum`,
    ]);

    db.transaction(() => {
      for (const r of allRows) {
        if (r.donationSessionId) {
          upsertInsuff.run(r.donationSessionId, PREDICTION_MODEL_VERSION, factorsJson);
        }
      }
      for (const b of behOnlyRows) {
        upsertInsuff.run(b.donation_session_id, PREDICTION_MODEL_VERSION, factorsJson);
      }
    })();

    return {
      audit,
      validationMetrics: null,
      recentPredictionsCount: allRows.length + behOnlyRows.length,
      note: 'Probability scoring withheld until minimum historical terminal sample size is reached.',
    };
  }

  // Strictly chronological train / validation split (first 75% train, latest 25% validation)
  const labeled = allRows
    .filter((r): r is FeatureRow & { label: 0 | 1 } => r.label === 0 || r.label === 1)
    .sort((a, b) => a.createdAtMs - b.createdAtMs);

  const splitIndex = Math.max(
    10,
    Math.min(labeled.length - 5, Math.floor(labeled.length * 0.75))
  );
  const trainSet = labeled.slice(0, splitIndex).map((r) => ({ x: extractFeatureVector(r), y: r.label }));
  const valSet = labeled.slice(splitIndex).map((r) => ({ x: extractFeatureVector(r), y: r.label }));

  const model = trainRegularizedLogisticRegression(trainSet);

  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  let brierSum = 0;

  for (const sample of valSet) {
    let z = model.bias;
    for (let j = 0; j < FEATURE_LABELS.length; j++) {
      z += model.weights[j] * sample.x[j];
    }
    const prob = sigmoid(z);
    brierSum += (prob - sample.y) ** 2;
    const pred = prob >= 0.5 ? 1 : 0;
    if (pred === 1 && sample.y === 1) tp += 1;
    else if (pred === 1 && sample.y === 0) fp += 1;
    else if (pred === 0 && sample.y === 0) tn += 1;
    else fn += 1;
  }

  const valCount = Math.max(1, valSet.length);
  const accuracy = (tp + tn) / valCount;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const falsePositiveRate = fp + tn > 0 ? fp / (fp + tn) : 0;
  const brierScore = brierSum / valCount;

  const topFeatureWeights = FEATURE_LABELS.map((f, idx) => ({
    feature: f.key,
    label: f.label,
    weight: Math.round(model.weights[idx] * 1000) / 1000,
    direction:
      model.weights[idx] > 0.05
        ? ('positive' as const)
        : model.weights[idx] < -0.05
        ? ('negative' as const)
        : ('neutral' as const),
  })).sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));

  const validationMetrics: ValidationMetrics = {
    trainCount: trainSet.length,
    validationCount: valSet.length,
    validationPositiveCount: tp + fn,
    validationNegativeCount: tn + fp,
    baselinePositiveRate:
      Math.round((trainSet.filter((s) => s.y === 1).length / Math.max(1, trainSet.length)) * 1000) /
      1000,
    accuracy: Math.round(accuracy * 1000) / 1000,
    precision: Math.round(precision * 1000) / 1000,
    recall: Math.round(recall * 1000) / 1000,
    f1Score: Math.round(f1Score * 1000) / 1000,
    falsePositiveRate: Math.round(falsePositiveRate * 1000) / 1000,
    brierScore: Math.round(brierScore * 1000) / 1000,
    topFeatureWeights,
  };

  // Refit on full labeled history for scoring live/unlabeled sessions (still never modifies financial state)
  const fullModel = trainRegularizedLogisticRegression(
    labeled.map((r) => ({ x: extractFeatureVector(r), y: r.label }))
  );

  const upsertPred = db.prepare(
    `
    INSERT INTO donation_behaviour_predictions (
      donation_session_id, model_version, readiness_status, estimated_probability,
      likelihood_band, evidence_quality, top_factors_json, predicted_at
    )
    VALUES (?, ?, 'READY', ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(donation_session_id) DO UPDATE SET
      model_version = excluded.model_version,
      readiness_status = 'READY',
      estimated_probability = excluded.estimated_probability,
      likelihood_band = excluded.likelihood_band,
      evidence_quality = excluded.evidence_quality,
      top_factors_json = excluded.top_factors_json,
      predicted_at = datetime('now')
  `
  );

  db.transaction(() => {
    for (const r of allRows) {
      if (!r.donationSessionId) continue;
      const vec = extractFeatureVector(r);
      let z = fullModel.bias;
      const contributions: Array<{ label: string; contrib: number }> = [];
      for (let j = 0; j < FEATURE_LABELS.length; j++) {
        const c = fullModel.weights[j] * vec[j];
        z += c;
        if (vec[j] > 0) {
          contributions.push({ label: FEATURE_LABELS[j].label, contrib: c });
        }
      }
      const prob = Math.round(sigmoid(z) * 1000) / 1000;
      const band: 'HIGH' | 'MEDIUM' | 'LOW' =
        prob >= 0.65 ? 'HIGH' : prob >= 0.35 ? 'MEDIUM' : 'LOW';
      const signalStrength = vec.reduce((acc, v) => acc + (v > 0 ? 1 : 0), 0);
      const evidenceQuality: 'strong' | 'moderate' | 'sparse' =
        signalStrength >= 4 ? 'strong' : signalStrength >= 2 ? 'moderate' : 'sparse';

      contributions.sort((a, b) => Math.abs(b.contrib) - Math.abs(a.contrib));
      const topFactors = contributions
        .slice(0, 3)
        .map((c) => `${c.label} (${c.contrib >= 0 ? '+' : ''}${c.contrib.toFixed(2)})`);
      if (topFactors.length === 0) {
        topFactors.push('Baseline prior only (minimal QR interaction observed yet)');
      }

      upsertPred.run(
        r.donationSessionId,
        PREDICTION_MODEL_VERSION,
        prob,
        band,
        evidenceQuality,
        JSON.stringify(topFactors)
      );
    }
  })();

  return {
    audit,
    validationMetrics,
    recentPredictionsCount: allRows.length,
    note: 'Probabilities estimate completion likelihood from historical behavioural patterns and are NEVER payment verification.',
  };
}
