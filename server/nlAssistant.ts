import { db } from './db.ts';
import { evaluateAndScoreBehaviourSessions } from './predictionEngine.ts';
import { getMetaAttributionAndOptimisation } from './metaMarketingService.ts';

export interface AssistantQueryResponse {
  answered: boolean;
  intent: string;
  answer: string;
  metrics: Array<{ label: string; value: string | number }>;
  sampleSize: number;
  dateRange: { startDate: string; endDate: string; label: string };
  dataSource: string;
  caveats: string[];
}

function isoDateDaysAgo(days: number): string {
  return new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
}

function resolveDateRangeFromQuestion(
  question: string,
  explicitStart?: string,
  explicitEnd?: string
): { startDate: string; endDate: string; label: string } {
  const q = question.toLowerCase();
  const today = new Date().toISOString().slice(0, 10);

  if (explicitStart && explicitEnd && /^\d{4}-\d{2}-\d{2}$/.test(explicitStart) && /^\d{4}-\d{2}-\d{2}$/.test(explicitEnd)) {
    return { startDate: explicitStart, endDate: explicitEnd, label: `${explicitStart} to ${explicitEnd}` };
  }
  if (q.includes('yesterday')) {
    const y = isoDateDaysAgo(1);
    return { startDate: y, endDate: y, label: `Yesterday (${y})` };
  }
  if (q.includes('today')) {
    return { startDate: today, endDate: today, label: `Today (${today})` };
  }
  if (q.includes('last week')) {
    return { startDate: isoDateDaysAgo(14), endDate: isoDateDaysAgo(7), label: 'Previous 7-day window' };
  }
  if (q.includes('this week') || q.includes('7 days') || q.includes('seven days')) {
    return { startDate: isoDateDaysAgo(7), endDate: today, label: 'Last 7 days' };
  }
  if (q.includes('30 days') || q.includes('this month') || q.includes('month')) {
    return { startDate: isoDateDaysAgo(30), endDate: today, label: 'Last 30 days' };
  }
  return { startDate: '2020-01-01', endDate: today, label: 'All recorded history' };
}

/**
 * Strict read-only natural language query engine backed EXCLUSIVELY by predefined parameterized queries.
 * Zero arbitrary SQL generation, zero raw PII exposure, zero metric fabrication.
 */
export function answerDonorIntelligenceQuestion(params: {
  question: string;
  startDate?: string;
  endDate?: string;
}): AssistantQueryResponse {
  const question = String(params.question || '').trim();
  const q = question.toLowerCase();
  const dateRange = resolveDateRangeFromQuestion(question, params.startDate, params.endDate);
  const { startDate, endDate } = dateRange;

  const baseCaveats = [
    'Behavioural engagement and predicted likelihood never indicate verified payment.',
  ];

  if (!question || question.length < 4) {
    return {
      answered: false,
      intent: 'invalid_question',
      answer: 'Insufficient recorded data to answer this question reliably.',
      metrics: [],
      sampleSize: 0,
      dateRange,
      dataSource: 'Validation check',
      caveats: ['Please enter a specific question about donor behaviour, QR stages, campaigns, amounts, Meta reporting, or model readiness.'],
    };
  }

  // 1. Specific Donation / Session Journey lookup (SF-YYYYMMDD-XXXXXX)
  const refMatch = question.match(/\b(SF-\d{8}-[A-F0-9]{6})\b/i);
  if (refMatch) {
    const ref = refMatch[1].toUpperCase();
    const beh = db
      .prepare('SELECT * FROM donation_behaviour_sessions WHERE donation_session_id = ?')
      .get(ref) as Record<string, unknown> | undefined;
    const don = db
      .prepare(
        `
        SELECT d.receipt_number, d.amount_paise, d.status, d.payment_state, d.created_at, d.verified_at,
               c.title AS campaign_title
        FROM donations d
        LEFT JOIN campaigns c ON c.id = d.campaign_id
        WHERE d.receipt_number = ?
      `
      )
      .get(ref) as Record<string, unknown> | undefined;

    if (!beh && !don) {
      return {
        answered: false,
        intent: 'session_lookup',
        answer: 'Insufficient recorded data to answer this question reliably.',
        metrics: [],
        sampleSize: 0,
        dateRange,
        dataSource: 'donations + donation_behaviour_sessions',
        caveats: [`No recorded session matching ${ref} was found.`],
      };
    }

    const amountInr = Math.round(((Number(don?.amount_paise ?? beh?.amount_paise ?? 0)) / 100) * 100) / 100;
    const fgSec = beh ? Math.round(Number(beh.foreground_qr_ms || 0) / 1000) : 0;
    return {
      answered: true,
      intent: 'session_lookup',
      answer: `Session ${ref} is for ₹${amountInr} (${don?.campaign_title || beh?.campaign_slug || 'General Fund'}). Payment state is ${don?.payment_state || 'UNKNOWN'} (status: ${don?.status || 'unlinked'}); behavioural state is ${beh?.behavioural_state || 'NOT_RECORDED'} with ${fgSec}s QR foreground time and ${beh?.qr_return_count || 0} app-switch return(s).`,
      metrics: [
        { label: 'Donation Ref', value: ref },
        { label: 'Amount (INR)', value: `₹${amountInr}` },
        { label: 'Financial Payment State', value: String(don?.payment_state || 'N/A') },
        { label: 'Behavioural State', value: String(beh?.behavioural_state || 'N/A') },
        { label: 'QR Foreground Time', value: `${fgSec}s` },
        { label: 'QR App Returns', value: Number(beh?.qr_return_count || 0) },
      ],
      sampleSize: 1,
      dateRange,
      dataSource: 'donations + donation_behaviour_sessions',
      caveats: baseCaveats,
    };
  }

  // 2. Predictive model readiness or accuracy
  if (
    q.includes('model') ||
    q.includes('predict') ||
    q.includes('accura') ||
    q.includes('sufficient') ||
    q.includes('readiness') ||
    q.includes('training')
  ) {
    const pred = evaluateAndScoreBehaviourSessions();
    if (!pred.audit.isReadyForPrediction || !pred.validationMetrics) {
      return {
        answered: true,
        intent: 'prediction_readiness',
        answer: pred.audit.readinessMessage,
        metrics: [
          { label: 'Total Donations Recorded', value: pred.audit.totalDonations },
          { label: 'Verified Donations', value: pred.audit.verifiedCount },
          { label: 'Terminal Failed/Cancelled/Expired', value: pred.audit.failedCancelledExpiredCount },
          { label: 'Pending / Uncertain (Excluded)', value: pred.audit.pendingUncertainCount },
          { label: 'Minimum Labeled Required', value: pred.audit.minimumRequired.labeledTotal },
        ],
        sampleSize: pred.audit.totalDonations,
        dateRange,
        dataSource: 'Historical Data Readiness Audit',
        caveats: ['Probability predictions are withheld until the minimum labeled readiness gate is satisfied.'],
      };
    }

    return {
      answered: true,
      intent: 'prediction_accuracy',
      answer: `Chronological validation on ${pred.validationMetrics.validationCount} holdout sessions achieved ${(pred.validationMetrics.accuracy * 100).toFixed(1)}% accuracy (F1 ${(pred.validationMetrics.f1Score * 100).toFixed(1)}%, Brier score ${pred.validationMetrics.brierScore}).`,
      metrics: [
        { label: 'Validation Accuracy', value: `${(pred.validationMetrics.accuracy * 100).toFixed(1)}%` },
        { label: 'Precision', value: `${(pred.validationMetrics.precision * 100).toFixed(1)}%` },
        { label: 'Recall', value: `${(pred.validationMetrics.recall * 100).toFixed(1)}%` },
        { label: 'Validation Sample', value: pred.validationMetrics.validationCount },
      ],
      sampleSize: pred.audit.trainableLabeledCount,
      dateRange,
      dataSource: 'donation_behaviour_predictions chronological holdout validation',
      caveats: baseCaveats,
    };
  }

  // 3. QR viewed without paying
  if (
    (q.includes('qr') || q.includes('without paying') || q.includes('unpaid') || q.includes('abandoned')) &&
    !q.includes('campaign') &&
    !q.includes('reopen') &&
    !q.includes('return')
  ) {
    const row = db
      .prepare(
        `
        SELECT
          COUNT(*) AS total_qr,
          SUM(CASE WHEN COALESCE(d.status, 'pending') != 'verified' THEN 1 ELSE 0 END) AS unpaid_qr,
          SUM(CASE WHEN COALESCE(d.status, 'pending') = 'verified' THEN 1 ELSE 0 END) AS verified_qr
        FROM donation_behaviour_sessions bs
        LEFT JOIN donations d ON d.id = bs.donation_id
        WHERE substr(bs.created_at, 1, 10) >= ? AND substr(bs.created_at, 1, 10) <= ?
      `
      )
      .get(startDate, endDate) as { total_qr: number; unpaid_qr: number; verified_qr: number };

    const total = Number(row?.total_qr || 0);
    if (total === 0) {
      return {
        answered: false,
        intent: 'qr_without_paying',
        answer: 'Insufficient recorded data to answer this question reliably.',
        metrics: [],
        sampleSize: 0,
        dateRange,
        dataSource: 'donation_behaviour_sessions + donations',
        caveats: [`No QR sessions recorded for ${dateRange.label}.`],
      };
    }

    return {
      answered: true,
      intent: 'qr_without_paying',
      answer: `In ${dateRange.label}, ${row.unpaid_qr} of ${total} QR donation session(s) did not complete verified payment (${row.verified_qr} verified).`,
      metrics: [
        { label: 'Total QR Sessions', value: total },
        { label: 'QR Viewed Without Verified Payment', value: row.unpaid_qr },
        { label: 'Verified Payments', value: row.verified_qr },
      ],
      sampleSize: total,
      dateRange,
      dataSource: 'donation_behaviour_sessions + donations',
      caveats: baseCaveats,
    };
  }

  // 4. Reopened QR or returned after backgrounding
  if (q.includes('reopen') || q.includes('background') || q.includes('app switch') || (q.includes('return') && q.includes('qr'))) {
    const row = db
      .prepare(
        `
        SELECT
          COUNT(*) AS total_qr,
          SUM(CASE WHEN qr_return_count > 0 THEN 1 ELSE 0 END) AS returned_cnt,
          SUM(CASE WHEN qr_open_count > 1 THEN 1 ELSE 0 END) AS reopened_cnt
        FROM donation_behaviour_sessions
        WHERE substr(created_at, 1, 10) >= ? AND substr(created_at, 1, 10) <= ?
      `
      )
      .get(startDate, endDate) as { total_qr: number; returned_cnt: number; reopened_cnt: number };

    const total = Number(row?.total_qr || 0);
    if (total === 0) {
      return {
        answered: false,
        intent: 'qr_returns',
        answer: 'Insufficient recorded data to answer this question reliably.',
        metrics: [],
        sampleSize: 0,
        dateRange,
        dataSource: 'donation_behaviour_sessions',
        caveats: [`No QR sessions recorded for ${dateRange.label}.`],
      };
    }

    return {
      answered: true,
      intent: 'qr_returns',
      answer: `In ${dateRange.label}, ${row.returned_cnt} QR session(s) returned after hiding/switching to a UPI app, and ${row.reopened_cnt} reopened the QR page across ${total} total QR sessions.`,
      metrics: [
        { label: 'Total QR Sessions', value: total },
        { label: 'Returned After Backgrounding', value: row.returned_cnt },
        { label: 'Reopened QR Session', value: row.reopened_cnt },
      ],
      sampleSize: total,
      dateRange,
      dataSource: 'donation_behaviour_sessions',
      caveats: baseCaveats,
    };
  }

  // 5. Returning vs first-time visitors
  if (q.includes('returning') || q.includes('first-time') || q.includes('first time')) {
    const rows = db
      .prepare(
        `
        SELECT
          s.is_returning,
          COUNT(DISTINCT s.session_id) AS sessions_cnt,
          COUNT(DISTINCT bs.donation_session_id) AS qr_cnt,
          SUM(CASE WHEN d.status = 'verified' AND d.payment_state = 'SUCCESS' THEN 1 ELSE 0 END) AS verified_cnt
        FROM analytics_sessions s
        LEFT JOIN donation_behaviour_sessions bs ON bs.session_id = s.session_id
        LEFT JOIN donations d ON d.id = bs.donation_id
        WHERE substr(s.created_at, 1, 10) >= ? AND substr(s.created_at, 1, 10) <= ?
        GROUP BY s.is_returning
      `
      )
      .all(startDate, endDate) as Array<{
      is_returning: number;
      sessions_cnt: number;
      qr_cnt: number;
      verified_cnt: number;
    }>;

    const total = rows.reduce((a, r) => a + r.sessions_cnt, 0);
    if (total === 0) {
      return {
        answered: false,
        intent: 'returning_vs_new',
        answer: 'Insufficient recorded data to answer this question reliably.',
        metrics: [],
        sampleSize: 0,
        dateRange,
        dataSource: 'analytics_sessions + donations',
        caveats: [],
      };
    }

    const first = rows.find((r) => r.is_returning === 0) || { sessions_cnt: 0, qr_cnt: 0, verified_cnt: 0 };
    const ret = rows.find((r) => r.is_returning === 1) || { sessions_cnt: 0, qr_cnt: 0, verified_cnt: 0 };
    const firstRate = first.sessions_cnt > 0 ? ((first.verified_cnt / first.sessions_cnt) * 100).toFixed(1) : '0.0';
    const retRate = ret.sessions_cnt > 0 ? ((ret.verified_cnt / ret.sessions_cnt) * 100).toFixed(1) : '0.0';

    return {
      answered: true,
      intent: 'returning_vs_new',
      answer: `First-time visitors recorded ${first.verified_cnt}/${first.sessions_cnt} verified donations (${firstRate}%), compared to ${ret.verified_cnt}/${ret.sessions_cnt} verified (${retRate}%) among returning visitors in ${dateRange.label}.`,
      metrics: [
        { label: 'First-Time Sessions', value: first.sessions_cnt },
        { label: 'First-Time Verified Rate', value: `${firstRate}%` },
        { label: 'Returning Sessions', value: ret.sessions_cnt },
        { label: 'Returning Verified Rate', value: `${retRate}%` },
      ],
      sampleSize: total,
      dateRange,
      dataSource: 'analytics_sessions + donations',
      caveats: total < 20 ? [...baseCaveats, 'Low sample size; treat comparison cautiously.'] : baseCaveats,
    };
  }

  // 6. Mobile vs Desktop
  if (q.includes('mobile') || q.includes('desktop') || q.includes('device')) {
    const rows = db
      .prepare(
        `
        SELECT
          d.id,
          COALESCE(NULLIF(bs.device_category, ''), NULLIF(s.device_category, ''), 'unknown') AS device,
          d.status,
          d.payment_state
        FROM donations d
        LEFT JOIN donation_behaviour_sessions bs ON bs.donation_id = d.id
        LEFT JOIN analytics_sessions s ON s.session_id = bs.session_id
        WHERE substr(d.created_at, 1, 10) >= ? AND substr(d.created_at, 1, 10) <= ?
      `
      )
      .all(startDate, endDate) as Array<{ id: number; device: string; status: string; payment_state: string }>;

    if (rows.length === 0) {
      return {
        answered: false,
        intent: 'device_comparison',
        answer: 'Insufficient recorded data to answer this question reliably.',
        metrics: [],
        sampleSize: 0,
        dateRange,
        dataSource: 'donations + donation_behaviour_sessions',
        caveats: [],
      };
    }

    const mob = rows.filter((r) => r.device === 'mobile');
    const desk = rows.filter((r) => r.device === 'desktop');
    const mobVer = mob.filter((r) => r.status === 'verified' && r.payment_state === 'SUCCESS').length;
    const deskVer = desk.filter((r) => r.status === 'verified' && r.payment_state === 'SUCCESS').length;

    return {
      answered: true,
      intent: 'device_comparison',
      answer: `Mobile recorded ${mobVer}/${mob.length} verified donations vs ${deskVer}/${desk.length} verified on desktop (${rows.length - mob.length - desk.length} without recorded device telemetry).`,
      metrics: [
        { label: 'Mobile Verified / Total', value: `${mobVer} / ${mob.length}` },
        { label: 'Desktop Verified / Total', value: `${deskVer} / ${desk.length}` },
        { label: 'Total Donations Sampled', value: rows.length },
      ],
      sampleSize: rows.length,
      dateRange,
      dataSource: 'donations + donation_behaviour_sessions',
      caveats: baseCaveats,
    };
  }

  // 7. Meta spend / traffic vs direct traffic / Meta ads comparison
  if (q.includes('meta') || q.includes('ad ') || q.includes('ads') || q.includes('spend') || q.includes('direct')) {
    const metaComp = getMetaAttributionAndOptimisation({ startDate, endDate });
    const rows = db
      .prepare(
        `
        SELECT
          CASE WHEN s.referrer_category = 'meta_social' THEN 'Meta Traffic' ELSE 'Direct / Other' END AS bucket,
          COUNT(DISTINCT s.session_id) AS sessions_cnt,
          SUM(CASE WHEN d.status = 'verified' AND d.payment_state = 'SUCCESS' THEN 1 ELSE 0 END) AS verified_cnt
        FROM analytics_sessions s
        LEFT JOIN donation_behaviour_sessions bs ON bs.session_id = s.session_id
        LEFT JOIN donations d ON d.id = bs.donation_id
        WHERE substr(s.created_at, 1, 10) >= ? AND substr(s.created_at, 1, 10) <= ?
        GROUP BY bucket
      `
      )
      .all(startDate, endDate) as Array<{ bucket: string; sessions_cnt: number; verified_cnt: number }>;

    const totalSessions = rows.reduce((a, r) => a + r.sessions_cnt, 0);
    if (totalSessions === 0 && metaComp.reportingRows.length === 0) {
      return {
        answered: false,
        intent: 'meta_vs_direct',
        answer: 'Insufficient recorded data to answer this question reliably.',
        metrics: [],
        sampleSize: 0,
        dateRange,
        dataSource: 'analytics_sessions + meta_campaign_reporting',
        caveats: ['No Meta campaign reporting or attributed sessions found in this range.'],
      };
    }

    const metaB = rows.find((r) => r.bucket === 'Meta Traffic') || { sessions_cnt: 0, verified_cnt: 0 };
    const dirB = rows.find((r) => r.bucket === 'Direct / Other') || { sessions_cnt: 0, verified_cnt: 0 };
    const metaRate = metaB.sessions_cnt > 0 ? ((metaB.verified_cnt / metaB.sessions_cnt) * 100).toFixed(1) : '0.0';
    const dirRate = dirB.sessions_cnt > 0 ? ((dirB.verified_cnt / dirB.sessions_cnt) * 100).toFixed(1) : '0.0';

    const lowConvMeta = metaComp.comparison.filter((c) => c.metaSpendInr > 0 && c.verifiedDonations === 0);

    return {
      answered: true,
      intent: 'meta_vs_direct',
      answer: `Meta-referred traffic verified rate is ${metaRate}% (${metaB.verified_cnt}/${metaB.sessions_cnt} sessions) vs Direct/Other at ${dirRate}% (${dirB.verified_cnt}/${dirB.sessions_cnt} sessions).${
        lowConvMeta.length > 0
          ? ` Campaigns with spend and 0 verified donations: ${lowConvMeta.map((c) => c.campaignKey).join(', ')}.`
          : ''
      }`,
      metrics: [
        { label: 'Meta Sessions / Verified', value: `${metaB.sessions_cnt} / ${metaB.verified_cnt}` },
        { label: 'Direct & Other Sessions / Verified', value: `${dirB.sessions_cnt} / ${dirB.verified_cnt}` },
        { label: 'Imported/Synced Meta Campaigns', value: metaComp.comparison.filter((c) => c.sourceType !== 'first_party_only').length },
      ],
      sampleSize: totalSessions,
      dateRange,
      dataSource: 'analytics_sessions + meta_campaign_reporting + donations',
      caveats: [
        'Meta-reported conversions use ad attribution windows and may differ from first-party gateway/bank verified donations.',
      ],
    };
  }

  // 8. Average time from QR to UTR / Verification
  if (q.includes('average time') || q.includes('how long') || q.includes('time from qr') || q.includes('utr')) {
    const row = db
      .prepare(
        `
        SELECT
          COUNT(*) AS total_qr,
          AVG(time_to_utr_ms) AS avg_utr_ms,
          COUNT(time_to_utr_ms) AS utr_samples,
          AVG(time_utr_to_verified_ms) AS avg_ver_ms,
          COUNT(time_utr_to_verified_ms) AS ver_samples,
          AVG(NULLIF(foreground_qr_ms, 0)) AS avg_fg_ms
        FROM donation_behaviour_sessions
        WHERE substr(created_at, 1, 10) >= ? AND substr(created_at, 1, 10) <= ?
      `
      )
      .get(startDate, endDate) as {
      total_qr: number;
      avg_utr_ms: number | null;
      utr_samples: number;
      avg_ver_ms: number | null;
      ver_samples: number;
      avg_fg_ms: number | null;
    };

    if (!row || row.total_qr === 0 || row.utr_samples === 0) {
      return {
        answered: false,
        intent: 'timing_metrics',
        answer: 'Insufficient recorded data to answer this question reliably.',
        metrics: row?.total_qr ? [{ label: 'Total QR Sessions', value: row.total_qr }] : [],
        sampleSize: Number(row?.utr_samples || 0),
        dateRange,
        dataSource: 'donation_behaviour_sessions',
        caveats: ['No completed UTR submission timing samples exist in the selected range yet.'],
      };
    }

    const avgUtrSec = Math.round((row.avg_utr_ms || 0) / 1000);
    const avgVerSec = row.avg_ver_ms !== null ? Math.round(row.avg_ver_ms / 1000) : null;
    return {
      answered: true,
      intent: 'timing_metrics',
      answer: `Across ${row.utr_samples} UTR submission(s), average time from QR display to UTR entry is ${avgUtrSec}s${
        avgVerSec !== null ? ` and average verification lag after UTR is ${avgVerSec}s (${row.ver_samples} verified)` : ''
      }.`,
      metrics: [
        { label: 'Avg QR to UTR Time', value: `${avgUtrSec}s` },
        { label: 'UTR Timing Samples', value: row.utr_samples },
        { label: 'Avg UTR to Verified Time', value: avgVerSec !== null ? `${avgVerSec}s` : 'N/A' },
        { label: 'Avg QR Foreground Time', value: row.avg_fg_ms ? `${Math.round(row.avg_fg_ms / 1000)}s` : 'N/A' },
      ],
      sampleSize: row.utr_samples,
      dateRange,
      dataSource: 'donation_behaviour_sessions',
      caveats: baseCaveats,
    };
  }

  // 9. Donation amounts performance
  if (q.includes('amount') || q.includes('tier') || q.includes('rupee') || q.includes('₹')) {
    const rows = db
      .prepare(
        `
        SELECT
          CAST(ROUND(amount_paise / 100.0) AS INTEGER) AS amount_inr,
          COUNT(*) AS total_cnt,
          SUM(CASE WHEN status = 'verified' AND payment_state = 'SUCCESS' THEN 1 ELSE 0 END) AS verified_cnt
        FROM donations
        WHERE substr(created_at, 1, 10) >= ? AND substr(created_at, 1, 10) <= ?
        GROUP BY amount_inr
        ORDER BY total_cnt DESC
      `
      )
      .all(startDate, endDate) as Array<{ amount_inr: number; total_cnt: number; verified_cnt: number }>;

    const total = rows.reduce((a, r) => a + r.total_cnt, 0);
    if (total === 0) {
      return {
        answered: false,
        intent: 'amount_conversion',
        answer: 'Insufficient recorded data to answer this question reliably.',
        metrics: [],
        sampleSize: 0,
        dateRange,
        dataSource: 'donations',
        caveats: [],
      };
    }

    const withRate = rows.map((r) => ({
      ...r,
      rate: Math.round((r.verified_cnt / r.total_cnt) * 1000) / 10,
    }));
    const best = [...withRate].sort((a, b) => b.rate - a.rate || b.total_cnt - a.total_cnt)[0];
    const worst = [...withRate].sort((a, b) => a.rate - b.rate || b.total_cnt - a.total_cnt)[0];

    return {
      answered: true,
      intent: 'amount_conversion',
      answer: `Across ${total} donation attempt(s), ₹${best.amount_inr} had the highest verified conversion (${best.rate}%, ${best.verified_cnt}/${best.total_cnt}), while ₹${worst.amount_inr} had the lowest (${worst.rate}%, ${worst.verified_cnt}/${worst.total_cnt}).`,
      metrics: withRate.slice(0, 6).map((r) => ({
        label: `₹${r.amount_inr}`,
        value: `${r.verified_cnt}/${r.total_cnt} verified (${r.rate}%)`,
      })),
      sampleSize: total,
      dateRange,
      dataSource: 'donations',
      caveats: total < 15 ? [...baseCaveats, 'Small sample size per amount tier.'] : baseCaveats,
    };
  }

  // 10. Campaign abandonment / completion rate
  if (q.includes('campaign')) {
    const rows = db
      .prepare(
        `
        SELECT
          COALESCE(c.title, 'General Charitable Fund') AS campaign_title,
          COUNT(*) AS total_cnt,
          SUM(CASE WHEN d.status = 'verified' AND d.payment_state = 'SUCCESS' THEN 1 ELSE 0 END) AS verified_cnt,
          SUM(CASE WHEN d.status != 'verified' THEN 1 ELSE 0 END) AS unpaid_cnt
        FROM donations d
        LEFT JOIN campaigns c ON c.id = d.campaign_id
        WHERE substr(d.created_at, 1, 10) >= ? AND substr(d.created_at, 1, 10) <= ?
        GROUP BY COALESCE(c.title, 'General Charitable Fund')
        ORDER BY total_cnt DESC
      `
      )
      .all(startDate, endDate) as Array<{
      campaign_title: string;
      total_cnt: number;
      verified_cnt: number;
      unpaid_cnt: number;
    }>;

    const total = rows.reduce((a, r) => a + r.total_cnt, 0);
    if (total === 0) {
      return {
        answered: false,
        intent: 'campaign_performance',
        answer: 'Insufficient recorded data to answer this question reliably.',
        metrics: [],
        sampleSize: 0,
        dateRange,
        dataSource: 'donations + campaigns',
        caveats: [],
      };
    }

    const withRates = rows.map((r) => ({
      ...r,
      abandonPct: Math.round((r.unpaid_cnt / r.total_cnt) * 1000) / 10,
      completePct: Math.round((r.verified_cnt / r.total_cnt) * 1000) / 10,
    }));
    const highestAbandon = [...withRates].sort((a, b) => b.abandonPct - a.abandonPct || b.unpaid_cnt - a.unpaid_cnt)[0];
    const highestComplete = [...withRates].sort((a, b) => b.completePct - a.completePct || b.verified_cnt - a.verified_cnt)[0];

    return {
      answered: true,
      intent: 'campaign_performance',
      answer: `Highest non-verified / abandonment share: "${highestAbandon.campaign_title}" (${highestAbandon.abandonPct}%, ${highestAbandon.unpaid_cnt}/${highestAbandon.total_cnt}). Highest verified completion: "${highestComplete.campaign_title}" (${highestComplete.completePct}%, ${highestComplete.verified_cnt}/${highestComplete.total_cnt}).`,
      metrics: withRates.slice(0, 6).map((r) => ({
        label: r.campaign_title,
        value: `${r.verified_cnt}/${r.total_cnt} verified (${r.completePct}%)`,
      })),
      sampleSize: total,
      dateRange,
      dataSource: 'donations + campaigns',
      caveats: baseCaveats,
    };
  }

  // 11. General Verified vs Pending vs Failed donations summary
  if (q.includes('verified') || q.includes('pending') || q.includes('failed') || q.includes('summary') || q.includes('donations')) {
    const row = db
      .prepare(
        `
        SELECT
          COUNT(*) AS total_cnt,
          SUM(CASE WHEN status = 'verified' AND payment_state = 'SUCCESS' THEN 1 ELSE 0 END) AS verified_cnt,
          SUM(CASE WHEN status = 'pending' AND payment_state IN ('INITIATED', 'PENDING', 'PROCESSING') THEN 1 ELSE 0 END) AS pending_cnt,
          SUM(CASE WHEN utr_number != '' AND status != 'verified' THEN 1 ELSE 0 END) AS pending_utr_cnt,
          SUM(CASE WHEN status = 'failed' OR payment_state IN ('FAILED', 'CANCELLED', 'EXPIRED') THEN 1 ELSE 0 END) AS failed_cnt,
          COALESCE(SUM(CASE WHEN status = 'verified' AND payment_state = 'SUCCESS' THEN amount_paise ELSE 0 END), 0) AS verified_paise
        FROM donations
        WHERE substr(created_at, 1, 10) >= ? AND substr(created_at, 1, 10) <= ?
      `
      )
      .get(startDate, endDate) as {
      total_cnt: number;
      verified_cnt: number;
      pending_cnt: number;
      pending_utr_cnt: number;
      failed_cnt: number;
      verified_paise: number;
    };

    if (!row || row.total_cnt === 0) {
      return {
        answered: false,
        intent: 'donation_status_summary',
        answer: 'Insufficient recorded data to answer this question reliably.',
        metrics: [],
        sampleSize: 0,
        dateRange,
        dataSource: 'donations',
        caveats: [],
      };
    }

    const verifiedInr = Math.round((row.verified_paise / 100) * 100) / 100;
    return {
      answered: true,
      intent: 'donation_status_summary',
      answer: `In ${dateRange.label}: ${row.verified_cnt} verified donation(s) totalling ₹${verifiedInr.toLocaleString('en-IN')}, ${row.pending_cnt} pending (${row.pending_utr_cnt} with submitted UTR awaiting review), and ${row.failed_cnt} failed/cancelled/expired across ${row.total_cnt} total records.`,
      metrics: [
        { label: 'Verified Donations', value: row.verified_cnt },
        { label: 'Verified Amount', value: `₹${verifiedInr.toLocaleString('en-IN')}` },
        { label: 'Pending Sessions', value: row.pending_cnt },
        { label: 'Pending with UTR', value: row.pending_utr_cnt },
        { label: 'Failed / Expired / Cancelled', value: row.failed_cnt },
      ],
      sampleSize: row.total_cnt,
      dateRange,
      dataSource: 'donations',
      caveats: ['Only verified donations represent confirmed funds and trigger Meta Donate conversion tracking.'],
    };
  }

  return {
    answered: false,
    intent: 'unsupported_or_insufficient',
    answer: 'Insufficient recorded data to answer this question reliably.',
    metrics: [],
    sampleSize: 0,
    dateRange,
    dataSource: 'Intent router',
    caveats: [
      'Supported queries include: QR viewed without paying, campaign completion/abandonment, QR returns/reopens, Meta vs direct conversion, amount tier conversion, average QR-to-UTR time, returning vs new visitors, mobile vs desktop, model readiness, or looking up a specific SF-YYYYMMDD-XXXXXX reference.',
    ],
  };
}
