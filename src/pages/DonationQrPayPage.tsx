import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  Download,
  Lock,
  RefreshCw,
  Smartphone,
  XCircle,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { startQrVisibilityTracker, trackAnalyticsEvent } from '../utils/analyticsClient';
import { formatInrFromPaise } from '../utils/format';
import { clearPendingQrSession, loadPendingQrSession } from '../utils/qrSession';

type PaymentState =
  | 'INITIATED'
  | 'PENDING'
  | 'PROCESSING'
  | 'PAYMENT_PROCESSING'
  | 'SUCCESS'
  | 'FAILED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'REFUNDED';

interface QrStatusRecord {
  receiptNumber: string;
  status: 'pending' | 'verified' | 'failed' | 'refunded';
  paymentState: PaymentState;
  amountPaise: number;
  amountFormatted?: string;
  currency: string;
  donorDisplayName: string;
  isAnonymous: boolean;
  campaignTitle: string;
  campaignSlug: string | null;
  paymentGateway: string;
  gatewayOrderId: string | null;
  gatewayQrId?: string | null;
  gatewayPaymentId: string | null;
  beneficiaryLabel?: string;
  upiUri?: string | null;
  qrDataUrl?: string | null;
  expiresAt?: string | null;
  utrNumber?: string | null;
  createdAt: string;
  verifiedAt: string | null;
  receipt: Record<string, unknown> | null;
}

const ACTIVE_STATES = new Set<PaymentState>([
  'INITIATED',
  'PENDING',
  'PROCESSING',
  'PAYMENT_PROCESSING',
]);
const TERMINAL_NON_SUCCESS_STATES = new Set<PaymentState>([
  'FAILED',
  'CANCELLED',
  'EXPIRED',
  'REFUNDED',
]);

function formatCountdown(msRemaining: number): string {
  if (!Number.isFinite(msRemaining) || msRemaining <= 0) return '00:00';
  const totalSec = Math.floor(msRemaining / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export const DonationQrPayPage: React.FC = () => {
  const { queryParams, navigate } = useRouter();
  const { data, refresh } = useSiteData();
  const { t } = useLanguage();

  const ref = queryParams.get('ref') || '';
  const token = queryParams.get('token') || '';

  const [initialCached] = useState<QrStatusRecord | null>(() => {
    const cached = loadPendingQrSession(ref, token);
    if (!cached) return null;
    return {
      receiptNumber: cached.receiptNumber,
      status: 'pending',
      paymentState: 'PENDING',
      amountPaise: cached.amountPaise,
      amountFormatted: cached.amountFormatted,
      currency: cached.currency,
      donorDisplayName: 'Supporter',
      isAnonymous: false,
      campaignTitle: cached.campaignTitle,
      campaignSlug: cached.campaignSlug,
      paymentGateway: cached.paymentGateway,
      gatewayOrderId: cached.gatewayOrderId,
      gatewayQrId: null,
      gatewayPaymentId: null,
      beneficiaryLabel: cached.beneficiaryLabel,
      upiUri: cached.upiUri,
      qrDataUrl: cached.qrDataUrl,
      expiresAt: cached.expiresAt,
      utrNumber: null,
      createdAt: cached.createdAt,
      verifiedAt: null,
      receipt: null,
    };
  });

  const [record, setRecord] = useState<QrStatusRecord | null>(initialCached);
  const [initialLoading, setInitialLoading] = useState(!initialCached);
  const [checking, setChecking] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [remainingMs, setRemainingMs] = useState<number>(30 * 60 * 1000);
  const [utrOpen, setUtrOpen] = useState(false);
  const [utrInput, setUtrInput] = useState('');
  const [utrSubmitting, setUtrSubmitting] = useState(false);
  const [utrFeedback, setUtrFeedback] = useState<string | null>(null);
  const [utrError, setUtrError] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const qrOpenedTrackedRef = React.useRef<string>('');
  const qrRenderedTrackedRef = React.useRef<string>('');
  const utrStartedTrackedRef = React.useRef(false);

  const orgName = data?.settings.org_name || t.orgName;
  const razorpayKeyId = data?.paymentConfig?.razorpayKeyId || null;

  const handleStateRedirects = useCallback(
    async (next: QrStatusRecord) => {
      const refQ = encodeURIComponent(ref);
      const tokenQ = encodeURIComponent(token);
      if (next.status === 'verified' && next.paymentState === 'SUCCESS' && next.receipt) {
        clearPendingQrSession(ref);
        await refresh().catch(() => undefined);
        navigate(`/donate/success?ref=${refQ}&token=${tokenQ}`);
        return true;
      }
      if (
        next.status === 'failed' ||
        next.status === 'refunded' ||
        TERMINAL_NON_SUCCESS_STATES.has(next.paymentState)
      ) {
        clearPendingQrSession(ref);
        navigate(`/donate/failed?ref=${refQ}&token=${tokenQ}`);
        return true;
      }
      return false;
    },
    [navigate, ref, refresh, token]
  );

  const fetchStatus = useCallback(
    async (recheck = false, background = false) => {
      if (!ref || !token) {
        setError('Missing donation payment reference.');
        setInitialLoading(false);
        return;
      }
      if (!background) setChecking(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/donations/status/${encodeURIComponent(ref)}?token=${encodeURIComponent(token)}${
            recheck ? '&recheck=1' : ''
          }`
        );
        const rawText = await res.text();
        let json: (QrStatusRecord & { error?: string }) | null = null;
        if (rawText) {
          try {
            json = JSON.parse(rawText) as QrStatusRecord & { error?: string };
          } catch {
            json = null;
          }
        }
        if (!res.ok || !json || !json.receiptNumber) {
          // If a valid PENDING QR preview is active (e.g. cold serverless container), stay strictly PENDING
          if (initialCached) {
            if (recheck && !background) {
              setError(
                'Payment is still awaiting verification from the bank / payment gateway. Please wait a moment after paying or submit your UTR reference below.'
              );
            }
            return;
          }
          throw new Error(json?.error || 'Unable to load payment session.');
        }
        setRecord(json);
        if (json.utrNumber && !utrInput) {
          setUtrInput(json.utrNumber);
        }
        await handleStateRedirects(json);
      } catch (err) {
        if (!background && !initialCached) {
          setError(err instanceof Error ? err.message : 'Unable to check payment status.');
        }
      } finally {
        setInitialLoading(false);
        if (!background) setChecking(false);
      }
    },
    [handleStateRedirects, initialCached, ref, token, utrInput]
  );

  useEffect(() => {
    void fetchStatus(false, Boolean(initialCached));
  }, [fetchStatus, initialCached]);

  // First-party QR page open + visibility / app-switch timing lifecycle
  useEffect(() => {
    if (!record?.receiptNumber) return;
    const amountInr = Math.round((record.amountPaise / 100) * 100) / 100;

    if (qrOpenedTrackedRef.current !== record.receiptNumber) {
      qrOpenedTrackedRef.current = record.receiptNumber;
      trackAnalyticsEvent('qr_page_opened', {
        donationSessionId: record.receiptNumber,
        campaignSlug: record.campaignSlug || 'general-charitable-fund',
        donationAmountInr: amountInr,
        immediate: true,
      });
      if (initialCached) {
        trackAnalyticsEvent('qr_session_reopened', {
          donationSessionId: record.receiptNumber,
          campaignSlug: record.campaignSlug || 'general-charitable-fund',
          donationAmountInr: amountInr,
          metadata: { selection_source: 'cached_pending_session' },
        });
      }
    }

    const stopVisibility = startQrVisibilityTracker({
      donationSessionId: record.receiptNumber,
      campaignSlug: record.campaignSlug || 'general-charitable-fund',
      amountInr,
    });
    return () => stopVisibility();
  }, [record?.receiptNumber, record?.amountPaise, record?.campaignSlug, initialCached]);

  // Automatic polling while payment is active (PENDING / INITIATED / PROCESSING)
  useEffect(() => {
    if (!record || !ACTIVE_STATES.has(record.paymentState)) return;
    const interval = window.setInterval(() => {
      void fetchStatus(true, true);
    }, 6000);
    return () => window.clearInterval(interval);
  }, [fetchStatus, record]);

  // Live session expiry countdown
  useEffect(() => {
    if (!record?.expiresAt) return;
    const expiryMs = Date.parse(record.expiresAt);
    if (!Number.isFinite(expiryMs)) return;

    let triggeredExpiry = false;
    const updateTick = () => {
      const diff = expiryMs - Date.now();
      setRemainingMs(Math.max(0, diff));
      if (diff <= 0 && !triggeredExpiry) {
        triggeredExpiry = true;
        trackAnalyticsEvent('qr_session_expired', {
          donationSessionId: record.receiptNumber,
          campaignSlug: record.campaignSlug || 'general-charitable-fund',
          donationAmountInr: Math.round((record.amountPaise / 100) * 100) / 100,
          immediate: true,
        });
        void fetchStatus(true, true);
      }
    };
    updateTick();
    const timer = window.setInterval(updateTick, 1000);
    return () => window.clearInterval(timer);
  }, [fetchStatus, record?.expiresAt, record?.receiptNumber, record?.campaignSlug, record?.amountPaise]);

  const markProcessing = async () => {
    if (!record?.gatewayOrderId || !token) return;
    await fetch('/api/donations/processing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: record.gatewayOrderId,
        accessToken: token,
      }),
    }).catch(() => undefined);
    void fetchStatus(false, true);
  };

  const handleSubmitUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record?.gatewayOrderId || !token || utrSubmitting) return;
    const amountInr = Math.round((record.amountPaise / 100) * 100) / 100;
    const trimmed = utrInput.trim().toUpperCase();
    if (!/^[A-Z0-9]{10,22}$/.test(trimmed)) {
      setUtrError('Please enter a valid 10 to 22 character UPI Reference / UTR ID.');
      trackAnalyticsEvent('utr_submission_rejected', {
        donationSessionId: record.receiptNumber,
        campaignSlug: record.campaignSlug || 'general-charitable-fund',
        donationAmountInr: amountInr,
        metadata: { reason_code: 'client_format_invalid' },
      });
      return;
    }

    setUtrSubmitting(true);
    setUtrError(null);
    setUtrFeedback(null);
    try {
      const res = await fetch('/api/donations/submit-utr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: record.gatewayOrderId,
          accessToken: token,
          utrNumber: trimmed,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        message?: string;
        utrNumber?: string;
        paymentState?: PaymentState;
      };
      if (!res.ok) {
        trackAnalyticsEvent('utr_submission_rejected', {
          donationSessionId: record.receiptNumber,
          campaignSlug: record.campaignSlug || 'general-charitable-fund',
          donationAmountInr: amountInr,
          metadata: { reason_code: `http_${res.status}` },
        });
        throw new Error(json.error || 'Could not record UTR reference.');
      }
      trackAnalyticsEvent('utr_submitted', {
        donationSessionId: record.receiptNumber,
        campaignSlug: record.campaignSlug || 'general-charitable-fund',
        donationAmountInr: amountInr,
        immediate: true,
      });
      setUtrFeedback(
        json.message ||
          'UPI transaction reference saved. Your donation remains under verification until confirmed.'
      );
      await fetchStatus(true, true);
    } catch (err) {
      setUtrError(err instanceof Error ? err.message : 'Unable to save UTR reference.');
    } finally {
      setUtrSubmitting(false);
    }
  };

  const handleCancelPayment = async () => {
    if (!record?.gatewayOrderId || !token || cancelling) return;
    setCancelling(true);
    setError(null);
    const refQ = encodeURIComponent(ref);
    const tokenQ = encodeURIComponent(token);
    try {
      const res = await fetch('/api/donations/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: record.gatewayOrderId,
          accessToken: token,
        }),
      });
      const json = (await res.json()) as { status?: string; paymentState?: PaymentState };
      if (res.ok && json.status === 'verified' && json.paymentState === 'SUCCESS') {
        await refresh().catch(() => undefined);
        navigate(`/donate/success?ref=${refQ}&token=${tokenQ}`);
        return;
      }
      if (json.paymentState === 'PROCESSING' || json.paymentState === 'PAYMENT_PROCESSING') {
        navigate(`/donate/pending?ref=${refQ}&token=${tokenQ}`);
        return;
      }
      navigate(`/donate/failed?ref=${refQ}&token=${tokenQ}`);
    } catch {
      navigate(`/donate/failed?ref=${refQ}&token=${tokenQ}`);
    } finally {
      setCancelling(false);
    }
  };

  const handleOpenRazorpayCheckout = async () => {
    if (!record?.gatewayOrderId || !razorpayKeyId) return;
    const loaded = await loadRazorpayScript();
    if (!loaded || !window.Razorpay) {
      setError('Unable to load checkout window. Please use the UPI QR code above.');
      return;
    }

    await markProcessing();

    const refQ = encodeURIComponent(ref);
    const tokenQ = encodeURIComponent(token);
    let handled = false;

    const rzp = new window.Razorpay({
      key: razorpayKeyId,
      amount: record.amountPaise,
      currency: 'INR',
      name: orgName,
      description: record.campaignTitle,
      order_id: record.gatewayOrderId,
      theme: { color: data?.settings?.primary_color || '#145C43' },
      handler: async (resp: Record<string, string>) => {
        handled = true;
        setChecking(true);
        try {
          const verifyRes = await fetch('/api/donations/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orderId: record.gatewayOrderId,
              paymentId: resp.razorpay_payment_id,
              signature: resp.razorpay_signature,
              accessToken: token,
            }),
          });
          const vJson = (await verifyRes.json()) as {
            status?: string;
            paymentState?: PaymentState;
          };
          if (verifyRes.ok && vJson.status === 'verified' && vJson.paymentState === 'SUCCESS') {
            await refresh().catch(() => undefined);
            navigate(`/donate/success?ref=${refQ}&token=${tokenQ}`);
          } else if (vJson.status === 'pending') {
            await fetchStatus(true, false);
          } else {
            navigate(`/donate/failed?ref=${refQ}&token=${tokenQ}`);
          }
        } catch {
          await fetchStatus(true, false);
        } finally {
          setChecking(false);
        }
      },
      modal: {
        ondismiss: () => {
          if (!handled) {
            void fetchStatus(true, false);
          }
        },
      },
    });

    rzp.on('payment.failed', () => {
      if (!handled) {
        handled = true;
        void fetchStatus(true, false);
      }
    });

    rzp.open();
  };

  if (initialLoading && !record) {
    return (
      <div className="bg-[#F4F8F5] min-h-[75vh] py-16">
        <div className="container-site max-w-2xl mx-auto text-center text-sm text-[#485951]">
          {t.outcomes.verifying}
        </div>
      </div>
    );
  }

  if (error && !record) {
    return (
      <div className="bg-[#F4F8F5] min-h-[75vh] py-16">
        <div className="container-site max-w-lg mx-auto">
          <div className="card-surface p-6 sm:p-8 text-center space-y-4">
            <AlertTriangle className="w-10 h-10 text-[#B91C1C] mx-auto" />
            <h1 className="heading-section">{t.outcomes.receiptUnavailable}</h1>
            <p className="text-sm text-[#485951]">{error}</p>
            <button type="button" onClick={() => navigate('/donate')} className="btn-primary">
              {t.qrPay.backToAmounts}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!record) return null;

  const qrEndpointUrl = `/api/donations/qr/${encodeURIComponent(record.receiptNumber)}?token=${encodeURIComponent(
    token
  )}`;
  const qrImgSrc = record.qrDataUrl || qrEndpointUrl;
  const displayAmount = formatInrFromPaise(record.amountPaise);
  const canPayRazorpayModal = Boolean(
    record.paymentGateway === 'razorpay' && razorpayKeyId && record.gatewayOrderId
  );

  return (
    <div className="bg-[#F4F8F5] min-h-[78vh] py-5 sm:py-12">
      <div className="container-site max-w-4xl mx-auto space-y-4 sm:space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/donate')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#485951] hover:text-[#145C43] min-h-[44px] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.qrPay.backToAmounts}</span>
          </button>

          <BrandMark
            logoUrl={data?.settings.logo_url}
            orgName={orgName}
            variant="full"
            size="sm"
          />
        </div>

        <div className="card-surface overflow-hidden">
          <div className="bg-[#145C43] text-white px-5 py-4 sm:px-8 sm:py-5 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-semibold text-white">
                {t.qrPay.completeDonationTitle}
              </h1>
              <p className="text-xs sm:text-sm text-[#EBF5EE] mt-0.5 truncate">{record.campaignTitle}</p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-[11px] uppercase tracking-wider text-[#F0C869] font-semibold">
                {t.qrPay.amountToPayLabel}
              </p>
              <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-white">
                {displayAmount}
              </p>
            </div>
          </div>

          <div className="p-4 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-7 items-start">
            {/* Left column: Pure, clean, unbranded server-generated amount-locked UPI QR */}
            <div className="md:col-span-5 flex flex-col items-center space-y-4">
              <div className="w-full max-w-[260px] sm:max-w-[280px] bg-white border border-[#DCE6DF] rounded-2xl p-4 sm:p-5 flex items-center justify-center shadow-xs">
                <img
                  src={qrImgSrc}
                  alt={`UPI QR code for ${displayAmount} donation reference ${record.receiptNumber}`}
                  width={240}
                  height={240}
                  onLoad={() => {
                    if (qrRenderedTrackedRef.current !== record.receiptNumber) {
                      qrRenderedTrackedRef.current = record.receiptNumber;
                      trackAnalyticsEvent('qr_rendered', {
                        donationSessionId: record.receiptNumber,
                        campaignSlug: record.campaignSlug || 'general-charitable-fund',
                        donationAmountInr: Math.round((record.amountPaise / 100) * 100) / 100,
                      });
                    }
                  }}
                  className="w-full max-w-[220px] sm:max-w-[240px] aspect-square object-contain block"
                />
              </div>

              <div className="w-full max-w-[260px] sm:max-w-[280px] grid grid-cols-1 gap-2.5">
                {record.upiUri && (
                  <a
                    href={record.upiUri}
                    onClick={() => {
                      trackAnalyticsEvent('qr_copy_clicked', {
                        donationSessionId: record.receiptNumber,
                        campaignSlug: record.campaignSlug || 'general-charitable-fund',
                        donationAmountInr: Math.round((record.amountPaise / 100) * 100) / 100,
                        metadata: { selection_source: 'open_upi_app_intent' },
                        useBeacon: true,
                      });
                      void markProcessing();
                    }}
                    className="btn-primary w-full !min-h-[48px]"
                  >
                    <Smartphone className="w-4 h-4 shrink-0" />
                    <span>{t.qrPay.openUpiAppBtn}</span>
                  </a>
                )}

                <a
                  href={qrImgSrc}
                  download={`sanwariya-qr-${record.receiptNumber}.png`}
                  onClick={() => {
                    trackAnalyticsEvent('qr_download_clicked', {
                      donationSessionId: record.receiptNumber,
                      campaignSlug: record.campaignSlug || 'general-charitable-fund',
                      donationAmountInr: Math.round((record.amountPaise / 100) * 100) / 100,
                    });
                  }}
                  className="btn-secondary w-full !min-h-[46px]"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>{t.qrPay.saveQrBtn}</span>
                </a>
              </div>
            </div>

            {/* Right column: Verification state, details, UTR entry & actions */}
            <div className="md:col-span-7 space-y-4 sm:space-y-5">
              <div className="flex items-center justify-between gap-3 bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-4 py-3 text-xs sm:text-sm text-[#92400E]">
                <div className="flex items-center gap-2 font-medium">
                  <Clock className="w-4 h-4 shrink-0 text-[#B45309]" />
                  <span>
                    {t.qrPay.waitingForPayment} ({record.paymentState})
                  </span>
                </div>
                <span className="font-mono text-xs font-semibold tabular-nums text-[#B45309] shrink-0">
                  {formatCountdown(remainingMs)}
                </span>
              </div>

              <p className="text-sm text-[#17241E] leading-relaxed">
                {t.qrPay.scanInstructions}
              </p>
              <p className="text-xs text-[#485951] bg-[#F4F8F5] border border-[#DCE6DF] rounded-xl px-3.5 py-2.5">
                {t.qrPay.exactAmountLockedNote}
              </p>

              <dl className="divide-y divide-[#EAF3EC] text-sm border-y border-[#EAF3EC]">
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#485951]">{t.qrPay.amountToPayLabel}</dt>
                  <dd className="font-mono font-bold text-[#145C43] tabular-nums">
                    {displayAmount}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#485951]">{t.qrPay.beneficiaryLabel}</dt>
                  <dd className="font-medium text-[#17241E] text-right">
                    {record.beneficiaryLabel || t.qrPay.beneficiaryAccount}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#485951]">{t.qrPay.paymentRefLabel}</dt>
                  <dd className="flex items-center justify-end gap-2 font-mono font-semibold text-[#17241E] text-right break-all">
                    <span>{record.receiptNumber}</span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(record.receiptNumber).catch(() => undefined);
                        setCopiedRef(true);
                        trackAnalyticsEvent('qr_copy_clicked', {
                          donationSessionId: record.receiptNumber,
                          campaignSlug: record.campaignSlug || 'general-charitable-fund',
                          donationAmountInr: Math.round((record.amountPaise / 100) * 100) / 100,
                          metadata: { selection_source: 'copy_payment_ref' },
                        });
                        window.setTimeout(() => setCopiedRef(false), 1800);
                      }}
                      title="Copy payment reference"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#DCE6DF] bg-[#F4F8F5] text-[11px] font-sans font-medium text-[#145C43] hover:bg-[#EAF3EC] cursor-pointer"
                    >
                      {copiedRef ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedRef ? 'Copied' : 'Copy'}</span>
                    </button>
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#485951]">{t.qrPay.expiresInLabel}</dt>
                  <dd className="font-mono tabular-nums text-[#17241E]">
                    {formatCountdown(remainingMs)}
                  </dd>
                </div>
              </dl>

              {error && (
                <p
                  role="alert"
                  className="text-xs sm:text-sm font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3"
                >
                  {error}
                </p>
              )}

              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  disabled={checking || cancelling}
                  onClick={() => {
                    trackAnalyticsEvent('qr_refresh_clicked', {
                      donationSessionId: record.receiptNumber,
                      campaignSlug: record.campaignSlug || 'general-charitable-fund',
                      donationAmountInr: Math.round((record.amountPaise / 100) * 100) / 100,
                    });
                    void fetchStatus(true, false);
                  }}
                  className="btn-primary flex-1 !min-h-[48px]"
                >
                  <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
                  <span>{checking ? t.qrPay.checkingBtn : t.qrPay.checkStatusBtn}</span>
                </button>

                {canPayRazorpayModal && (
                  <button
                    type="button"
                    disabled={checking || cancelling}
                    onClick={() => void handleOpenRazorpayCheckout()}
                    className="btn-secondary !min-h-[46px]"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>{t.qrPay.payViaCardBtn}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={cancelling || checking}
                  onClick={() => void handleCancelPayment()}
                  className="btn-secondary !text-[#B91C1C] !border-[#FECACA] hover:!bg-[#FEF2F2] !min-h-[46px]"
                >
                  <XCircle className="w-4 h-4" />
                  <span>{cancelling ? t.qrPay.cancellingBtn : t.qrPay.cancelBtn}</span>
                </button>
              </div>

              {/* Optional 12-digit UTR submission for verification review (strictly never marks SUCCESS) */}
              <div className="border border-[#DCE6DF] rounded-xl bg-[#F4F8F5]">
                <button
                  type="button"
                  onClick={() =>
                    setUtrOpen((prev) => {
                      const next = !prev;
                      trackAnalyticsEvent(next ? 'qr_instructions_opened' : 'qr_instructions_closed', {
                        donationSessionId: record.receiptNumber,
                        campaignSlug: record.campaignSlug || 'general-charitable-fund',
                        donationAmountInr: Math.round((record.amountPaise / 100) * 100) / 100,
                      });
                      return next;
                    })
                  }
                  className="w-full px-4 py-3 min-h-[46px] flex items-center justify-between gap-2 text-left text-xs sm:text-sm font-medium text-[#17241E] cursor-pointer"
                >
                  <span>{t.qrPay.utrToggleTitle}</span>
                  {utrOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#485951] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#485951] shrink-0" />
                  )}
                </button>

                {utrOpen && (
                  <form
                    onSubmit={handleSubmitUtr}
                    className="px-4 pb-4 pt-2 space-y-3 border-t border-[#DCE6DF]"
                  >
                    <div>
                      <label
                        htmlFor="upi-utr-input"
                        className="block text-xs font-medium text-[#485951] mb-1"
                      >
                        {t.qrPay.utrLabel}
                      </label>
                      <input
                        id="upi-utr-input"
                        type="text"
                        value={utrInput}
                        onFocus={() => {
                          if (!utrStartedTrackedRef.current) {
                            utrStartedTrackedRef.current = true;
                            trackAnalyticsEvent('utr_submission_started', {
                              donationSessionId: record.receiptNumber,
                              campaignSlug: record.campaignSlug || 'general-charitable-fund',
                              donationAmountInr: Math.round((record.amountPaise / 100) * 100) / 100,
                            });
                          }
                        }}
                        onChange={(e) => {
                          setUtrInput(e.target.value.toUpperCase());
                          setUtrError(null);
                        }}
                        placeholder={t.qrPay.utrPlaceholder}
                        maxLength={22}
                        className="input-field font-mono uppercase"
                      />
                    </div>
                    <p className="text-[11px] text-[#485951] leading-relaxed">
                      {t.qrPay.utrHelpNote}
                    </p>
                    {utrError && <p className="text-xs text-[#B91C1C]">{utrError}</p>}
                    {utrFeedback && (
                      <p className="text-xs text-[#145C43] bg-[#EAF3EC] border border-[#BFD3C4] rounded-xl p-2.5 flex items-start gap-2">
                        <Check className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{utrFeedback}</span>
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={utrSubmitting}
                      className="btn-secondary w-full !min-h-[44px] !text-xs sm:!text-sm"
                    >
                      {utrSubmitting ? t.qrPay.utrSubmittingBtn : t.qrPay.utrSubmitBtn}
                    </button>
                  </form>
                )}
              </div>

              <p className="flex items-center gap-2 text-xs text-[#485951]">
                <Lock className="w-3.5 h-3.5 text-[#145C43] shrink-0" />
                <span>{t.donatePage.securityNote}</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
