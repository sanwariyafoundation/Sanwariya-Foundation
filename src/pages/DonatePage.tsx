import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Heart, Lock, QrCode } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { getLocalizedCampaign } from '../i18n/campaignCopy';
import { consumeDonatePrefill } from '../utils/donateNav';
import { formatInrRupees } from '../utils/format';
import {
  getMetaBrowserContext,
  trackInitiateCheckout,
  trackViewContent,
} from '../utils/metaPixel';
import {
  ensureAnalyticsSession,
  getAnalyticsSessionContext,
  trackAnalyticsEvent,
} from '../utils/analyticsClient';
import {
  createPendingFallbackQrSession,
  OFFICIAL_BASE_UPI,
  savePendingQrSession,
} from '../utils/qrSession';

const MIN_DONATION_RUPEES = 22;
const SUGGESTED_AMOUNTS = [101, 251, 501, 1100, 2500, 5000] as const;

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (resp: Record<string, unknown>) => void) => void;
    };
  }
}

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `don_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

interface CreateOrderResponse {
  error?: string;
  message?: string;
  errorMessage?: string;
  orderId?: string;
  receiptNumber?: string;
  accessToken?: string;
  amountPaise?: number;
  amountFormatted?: string;
  paymentGateway?: string;
  mode?: string;
  beneficiaryLabel?: string;
  upiUri?: string;
  qrDataUrl?: string;
  expiresAt?: string;
  campaignTitle?: string;
}

export const DonatePage: React.FC = () => {
  const { queryParams, navigate } = useRouter();
  const { data } = useSiteData();
  const { lang, t } = useLanguage();

  const campaigns = data?.campaigns || [];

  const initialPrefill = useMemo(() => consumeDonatePrefill(), []);
  const initialCampaignParam =
    queryParams.get('campaign') ||
    (initialPrefill?.campaignId != null ? String(initialPrefill.campaignId) : '');
  const rawAmountParam =
    queryParams.get('amount') ||
    (initialPrefill?.amountRupees != null ? String(initialPrefill.amountRupees) : '');
  const initialAmountParam = Number(rawAmountParam);

  const [selectedCampaignId, setSelectedCampaignId] = useState<string>('');
  const [amountRupees, setAmountRupees] = useState<number>(
    Number.isFinite(initialAmountParam) && initialAmountParam >= MIN_DONATION_RUPEES
      ? initialAmountParam
      : 501
  );
  const [customAmount, setCustomAmount] = useState<string>(
    Number.isFinite(initialAmountParam) &&
      initialAmountParam >= MIN_DONATION_RUPEES &&
      !(SUGGESTED_AMOUNTS as readonly number[]).includes(initialAmountParam)
      ? String(initialAmountParam)
      : ''
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attemptRef = useRef<{ signature: string; key: string; trackedCheckoutKey: string }>({
    signature: '',
    key: createIdempotencyKey(),
    trackedCheckoutKey: '',
  });
  const viewedDonateRef = useRef(false);
  const formStartedRef = useRef(false);
  const lastTrackedAmountRef = useRef<number>(
    Number.isFinite(initialAmountParam) && initialAmountParam >= MIN_DONATION_RUPEES
      ? initialAmountParam
      : 501
  );

  useEffect(() => {
    if (!initialCampaignParam || campaigns.length === 0) return;
    const match = campaigns.find(
      (c) => String(c.id) === initialCampaignParam || c.slug === initialCampaignParam
    );
    if (match) {
      setSelectedCampaignId(String(match.id));
    }
  }, [initialCampaignParam, campaigns]);

  useEffect(() => {
    if (
      Number.isFinite(initialAmountParam) &&
      initialAmountParam >= MIN_DONATION_RUPEES &&
      (SUGGESTED_AMOUNTS as readonly number[]).includes(initialAmountParam)
    ) {
      setAmountRupees(initialAmountParam);
      setCustomAmount('');
    }
  }, [initialAmountParam]);

  const effectiveAmount = customAmount.trim() !== '' ? Number(customAmount) : amountRupees;
  const displayAmountLabel =
    Number.isFinite(effectiveAmount) && effectiveAmount > 0
      ? formatInrRupees(effectiveAmount)
      : '₹0';

  const selectedCampaign = campaigns.find((c) => String(c.id) === selectedCampaignId) || null;
  const selectedCampaignLabel = selectedCampaign
    ? getLocalizedCampaign(selectedCampaign, lang).title
    : t.donatePage.generalFund;

  useEffect(() => {
    if (viewedDonateRef.current) return;
    viewedDonateRef.current = true;
    const matched =
      initialCampaignParam && campaigns.length > 0
        ? campaigns.find(
            (c) => String(c.id) === initialCampaignParam || c.slug === initialCampaignParam
          )
        : null;
    trackAnalyticsEvent('donate_page_view', {
      campaignId: matched?.id ?? null,
      campaignSlug: matched?.slug || 'general-charitable-fund',
      donationAmountInr: effectiveAmount > 0 ? effectiveAmount : null,
    });
    trackViewContent({
      contentName: matched ? getLocalizedCampaign(matched, lang).title : 'Sanwariya Foundation Donation',
      contentIds: [matched?.slug || 'general-charitable-fund'],
      contentType: 'product',
    });
  }, [campaigns, initialCampaignParam, lang]);

  const markFormStarted = () => {
    if (!formStartedRef.current) {
      formStartedRef.current = true;
      trackAnalyticsEvent('donation_form_started', {
        campaignId: selectedCampaign?.id ?? null,
        campaignSlug: selectedCampaign?.slug || 'general-charitable-fund',
        donationAmountInr: effectiveAmount > 0 ? effectiveAmount : null,
      });
    }
  };

  const handleSelectPreset = (val: number) => {
    markFormStarted();
    const prev = lastTrackedAmountRef.current;
    if (prev !== val) {
      trackAnalyticsEvent('donation_amount_changed', {
        campaignId: selectedCampaign?.id ?? null,
        campaignSlug: selectedCampaign?.slug || 'general-charitable-fund',
        donationAmountInr: val,
        metadata: { previous_amount_inr: prev, preset_vs_custom: 'preset' },
      });
    }
    lastTrackedAmountRef.current = val;
    trackAnalyticsEvent('donation_amount_selected', {
      campaignId: selectedCampaign?.id ?? null,
      campaignSlug: selectedCampaign?.slug || 'general-charitable-fund',
      donationAmountInr: val,
      metadata: { preset_vs_custom: 'preset' },
    });
    setAmountRupees(val);
    setCustomAmount('');
    setError(null);
  };

  const postCreateOrder = async (
    payload: {
      campaignId: number | null;
      amountRupees: number;
      idempotencyKey: string;
      metaContext: ReturnType<typeof getMetaBrowserContext>;
      analyticsContext?: ReturnType<typeof getAnalyticsSessionContext>;
    },
    idempotencyKey: string
  ): Promise<{ ok: boolean; status: number; data: CreateOrderResponse }> => {
    const res = await fetch('/api/donations/create-order', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(payload),
    });

    const rawText = await res.text();
    let parsed: CreateOrderResponse = {};
    if (rawText) {
      try {
        parsed = JSON.parse(rawText) as CreateOrderResponse;
      } catch {
        parsed = {};
      }
    }
    return { ok: res.ok, status: res.status, data: parsed };
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (!Number.isFinite(effectiveAmount) || effectiveAmount < MIN_DONATION_RUPEES) {
      setError(t.donatePage.errors.minAmount);
      return;
    }

    const amountPaise = Math.round(effectiveAmount * 100);
    if (!Number.isSafeInteger(amountPaise) || amountPaise < MIN_DONATION_RUPEES * 100) {
      setError(t.donatePage.errors.minAmount);
      return;
    }

    markFormStarted();
    const isCustom = customAmount.trim() !== '';
    if (isCustom) {
      trackAnalyticsEvent('custom_amount_entered', {
        campaignId: selectedCampaign?.id ?? null,
        campaignSlug: selectedCampaign?.slug || 'general-charitable-fund',
        donationAmountInr: effectiveAmount,
        metadata: { preset_vs_custom: 'custom' },
      });
    }
    trackAnalyticsEvent('donation_form_completed', {
      campaignId: selectedCampaign?.id ?? null,
      campaignSlug: selectedCampaign?.slug || 'general-charitable-fund',
      donationAmountInr: effectiveAmount,
      metadata: { preset_vs_custom: isCustom ? 'custom' : 'preset' },
    });
    trackAnalyticsEvent('donation_submit_clicked', {
      campaignId: selectedCampaign?.id ?? null,
      campaignSlug: selectedCampaign?.slug || 'general-charitable-fund',
      donationAmountInr: effectiveAmount,
      metadata: { preset_vs_custom: isCustom ? 'custom' : 'preset' },
    });

    await ensureAnalyticsSession().catch(() => null);

    const attemptSig = `${selectedCampaignId || 'general'}|${amountPaise}`;
    if (attemptRef.current.signature !== attemptSig) {
      attemptRef.current = {
        signature: attemptSig,
        key: createIdempotencyKey(),
        trackedCheckoutKey: '',
      };
    }
    const idempotencyKey = attemptRef.current.key;

    const requestPayload = {
      campaignId: selectedCampaignId ? Number(selectedCampaignId) : null,
      amountRupees: effectiveAmount,
      idempotencyKey,
      metaContext: getMetaBrowserContext(),
      analyticsContext: getAnalyticsSessionContext(),
    };

    setSubmitting(true);
    try {
      let attempt: { ok: boolean; status: number; data: CreateOrderResponse } | null = null;
      try {
        attempt = await postCreateOrder(requestPayload, idempotencyKey);
        if (!attempt.ok && attempt.status >= 500) {
          await new Promise((r) => window.setTimeout(r, 250));
          attempt = await postCreateOrder(requestPayload, idempotencyKey);
        }
      } catch {
        attempt = null;
      }

      // Surface genuine 4xx validation rejections (e.g. amount < ₹22) cleanly
      if (attempt && !attempt.ok && attempt.status >= 400 && attempt.status < 500) {
        const validationMsg =
          attempt.data.error || attempt.data.message || t.donatePage.errors.generic;
        trackAnalyticsEvent('donation_session_creation_failed', {
          campaignId: selectedCampaign?.id ?? null,
          campaignSlug: selectedCampaign?.slug || 'general-charitable-fund',
          donationAmountInr: effectiveAmount,
          metadata: { reason_code: `http_${attempt.status}` },
        });
        setError(validationMsg);
        return;
      }

      const orderData = attempt?.data;
      if (
        attempt?.ok &&
        orderData?.orderId &&
        orderData?.receiptNumber &&
        orderData?.accessToken
      ) {
        if (orderData.upiUri && orderData.qrDataUrl) {
          savePendingQrSession({
            receiptNumber: orderData.receiptNumber,
            accessToken: orderData.accessToken,
            gatewayOrderId: orderData.orderId,
            amountPaise: orderData.amountPaise || amountPaise,
            amountFormatted: orderData.amountFormatted || (amountPaise / 100).toFixed(2),
            currency: 'INR',
            campaignTitle: orderData.campaignTitle || selectedCampaignLabel,
            campaignSlug: selectedCampaign?.slug || null,
            paymentGateway: orderData.mode === 'razorpay' ? 'razorpay' : 'upi_qr',
            beneficiaryLabel: orderData.beneficiaryLabel || OFFICIAL_BASE_UPI.payeeName,
            upiUri: orderData.upiUri,
            qrDataUrl: orderData.qrDataUrl,
            expiresAt:
              orderData.expiresAt || new Date(Date.now() + 30 * 60 * 1000).toISOString(),
            createdAt: new Date().toISOString(),
            isClientGeneratedPending: false,
          });
        }

        if (attemptRef.current.trackedCheckoutKey !== idempotencyKey) {
          attemptRef.current.trackedCheckoutKey = idempotencyKey;
          trackInitiateCheckout({
            valueRupees: (orderData.amountPaise || amountPaise) / 100,
            contentIds: [selectedCampaign?.slug || 'general-charitable-fund'],
            contentName: orderData.campaignTitle || selectedCampaignLabel,
          });
        }

        trackAnalyticsEvent('donation_session_created', {
          donationSessionId: orderData.receiptNumber,
          campaignId: selectedCampaign?.id ?? null,
          campaignSlug: selectedCampaign?.slug || 'general-charitable-fund',
          donationAmountInr: (orderData.amountPaise || amountPaise) / 100,
          immediate: true,
        });
        trackAnalyticsEvent('qr_session_created', {
          donationSessionId: orderData.receiptNumber,
          campaignId: selectedCampaign?.id ?? null,
          campaignSlug: selectedCampaign?.slug || 'general-charitable-fund',
          donationAmountInr: (orderData.amountPaise || amountPaise) / 100,
          immediate: true,
        });

        const refParam = encodeURIComponent(orderData.receiptNumber);
        const tokenParam = encodeURIComponent(orderData.accessToken);
        attemptRef.current = { signature: '', key: createIdempotencyKey(), trackedCheckoutKey: '' };
        navigate(`/donate/pay?ref=${refParam}&token=${tokenParam}`);
        return;
      }

      // Fallback when backend/serverless is temporarily unreachable:
      // Generate an exact amount-locked PENDING QR from the official base UPI QR (never marks SUCCESS)
      const fallbackPendingSession = await createPendingFallbackQrSession({
        amountPaise,
        campaignTitle: selectedCampaignLabel,
        campaignSlug: selectedCampaign?.slug || null,
      });
      savePendingQrSession(fallbackPendingSession);
      if (attemptRef.current.trackedCheckoutKey !== idempotencyKey) {
        attemptRef.current.trackedCheckoutKey = idempotencyKey;
        trackInitiateCheckout({
          valueRupees: fallbackPendingSession.amountPaise / 100,
          contentIds: [selectedCampaign?.slug || 'general-charitable-fund'],
          contentName: fallbackPendingSession.campaignTitle,
        });
      }
      const refParam = encodeURIComponent(fallbackPendingSession.receiptNumber);
      const tokenParam = encodeURIComponent(fallbackPendingSession.accessToken);
      attemptRef.current = { signature: '', key: createIdempotencyKey(), trackedCheckoutKey: '' };
      navigate(`/donate/pay?ref=${refParam}&token=${tokenParam}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.donatePage.errors.generic);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F4F8F5] min-h-[75vh] py-6 sm:py-14">
      <div className="container-site max-w-lg mx-auto space-y-4 sm:space-y-5">
        {selectedCampaign && (
          <button
            type="button"
            onClick={() => navigate(`/campaigns/${selectedCampaign.slug}`)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#485951] hover:text-[#145C43] min-h-[44px] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.donatePage.backToCampaign}</span>
          </button>
        )}

        <form onSubmit={handleSubmitOrder} className="card-surface p-5 sm:p-8 space-y-5 sm:space-y-6">
          <div className="space-y-1 text-center">
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#17241E]">
              {t.donatePage.title}
            </h1>
            {selectedCampaign && (
              <p className="text-sm font-medium text-[#145C43]">{selectedCampaignLabel}</p>
            )}
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#485951]">
              {lang === 'hi' ? 'दान राशि चुनें (INR)' : 'Select Amount (INR)'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
              {SUGGESTED_AMOUNTS.map((rupees) => {
                const isSelected = customAmount.trim() === '' && amountRupees === rupees;
                return (
                  <button
                    key={rupees}
                    type="button"
                    onClick={() => handleSelectPreset(rupees)}
                    className={`py-3 px-3 min-h-[48px] rounded-xl text-base font-mono font-semibold tabular-nums border active:scale-[0.98] transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#145C43] text-white border-[#145C43] shadow-xs'
                        : 'bg-[#F4F8F5] text-[#17241E] border-[#DCE6DF] hover:bg-[#EAF3EC]'
                    }`}
                  >
                    ₹{rupees.toLocaleString('en-IN')}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="custom-amount" className="block text-sm font-medium text-[#485951] mb-1.5">
              {lang === 'hi' ? 'या अपनी राशि लिखें' : 'Or enter custom amount'}
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-base text-[#485951]">
                ₹
              </span>
              <input
                id="custom-amount"
                type="number"
                inputMode="numeric"
                min={MIN_DONATION_RUPEES}
                max={10000000}
                step="1"
                value={customAmount}
                onFocus={() => markFormStarted()}
                onChange={(e) => {
                  markFormStarted();
                  setCustomAmount(e.target.value);
                  setError(null);
                }}
                placeholder={lang === 'hi' ? `न्यूनतम ₹${MIN_DONATION_RUPEES}` : `Min ₹${MIN_DONATION_RUPEES}`}
                className="input-field !pl-8 !py-3 font-mono text-base"
              />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs sm:text-sm font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full !min-h-[50px] text-base"
          >
            {submitting ? (
              <Lock className="w-4 h-4" />
            ) : (
              <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {submitting
                ? t.donatePage.creatingOrder
                : lang === 'hi'
                ? `${displayAmountLabel} का QR से भुगतान करें`
                : `Pay ${displayAmountLabel} with QR`}
            </span>
          </button>

          <p className="flex items-center justify-center gap-1.5 text-xs text-[#485951] text-center">
            <Heart className="w-3.5 h-3.5 text-[#145C43] shrink-0" aria-hidden="true" />
            <span>
              {lang === 'hi'
                ? 'PhonePe, GPay, Paytm और BHIM के लिए सटीक राशि वाला डायनामिक UPI QR'
                : 'Exact amount-locked dynamic UPI QR for PhonePe, GPay, Paytm & BHIM'}
            </span>
          </p>
        </form>
      </div>
    </div>
  );
};
