import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp, Heart, Lock } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { getLocalizedCampaign } from '../i18n/campaignCopy';
import { consumeDonatePrefill } from '../utils/donateNav';
import { formatInrRupees } from '../utils/format';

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

  // Optional collapsible donor details (collapsed by default for minimal-friction giving)
  const [showDonorFields, setShowDonorFields] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [pan, setPan] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attemptRef = useRef<{ signature: string; key: string }>({
    signature: '',
    key: createIdempotencyKey(),
  });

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

  const handleSelectPreset = (val: number) => {
    setAmountRupees(val);
    setCustomAmount('');
    setError(null);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (!Number.isFinite(effectiveAmount) || effectiveAmount < MIN_DONATION_RUPEES) {
      setError(t.donatePage.errors.minAmount);
      return;
    }

    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    const cleanPan = pan.trim().toUpperCase();

    if (cleanPan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(cleanPan)) {
      setError(
        lang === 'hi'
          ? 'पैन नंबर 10 अक्षरों के मानक प्रारूप में होना चाहिए (जैसे ABCDE1234F)।'
          : 'PAN must follow the standard 10-character format (e.g. ABCDE1234F).'
      );
      return;
    }

    const attemptSig = `${selectedCampaignId || 'general'}|${Math.round(
      effectiveAmount * 100
    )}|${cleanName}|${cleanEmail}|${cleanPhone}|${cleanPan}`;
    if (attemptRef.current.signature !== attemptSig) {
      attemptRef.current = { signature: attemptSig, key: createIdempotencyKey() };
    }
    const idempotencyKey = attemptRef.current.key;

    setSubmitting(true);
    try {
      const res = await fetch('/api/donations/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          campaignId: selectedCampaignId ? Number(selectedCampaignId) : null,
          amountRupees: effectiveAmount,
          fullName: cleanName || undefined,
          email: cleanEmail || undefined,
          phone: cleanPhone || undefined,
          pan: cleanPan || undefined,
          idempotencyKey,
        }),
      });

      const orderData = (await res.json()) as {
        error?: string;
        orderId?: string;
        receiptNumber?: string;
        accessToken?: string;
      };

      if (!res.ok || !orderData.orderId || !orderData.receiptNumber || !orderData.accessToken) {
        throw new Error(orderData.error || t.donatePage.errors.generic);
      }

      const refParam = encodeURIComponent(orderData.receiptNumber);
      const tokenParam = encodeURIComponent(orderData.accessToken);
      attemptRef.current = { signature: '', key: createIdempotencyKey() };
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
                onChange={(e) => {
                  setCustomAmount(e.target.value);
                  setError(null);
                }}
                placeholder={lang === 'hi' ? `न्यूनतम ₹${MIN_DONATION_RUPEES}` : `Min ₹${MIN_DONATION_RUPEES}`}
                className="input-field !pl-8 !py-3 font-mono text-base"
              />
            </div>
          </div>

          <div className="border border-[#DCE6DF] rounded-xl bg-[#F4F8F5]">
            <button
              type="button"
              onClick={() => setShowDonorFields((prev) => !prev)}
              className="w-full px-4 py-3 min-h-[46px] flex items-center justify-between text-xs font-medium text-[#485951] hover:text-[#17241E] cursor-pointer"
            >
              <span>
                {lang === 'hi'
                  ? 'रसीद के लिए नाम / विवरण जोड़ें (वैकल्पिक)'
                  : 'Add Donor Details for Receipt (Optional)'}
              </span>
              {showDonorFields ? (
                <ChevronUp className="w-4 h-4 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" />
              )}
            </button>

            {showDonorFields && (
              <div className="px-4 pb-4 pt-2 space-y-3 border-t border-[#DCE6DF]">
                <div>
                  <label htmlFor="donor-name" className="block text-xs font-medium text-[#485951] mb-1">
                    {lang === 'hi' ? 'पूरा नाम' : 'Full Name'}
                  </label>
                  <input
                    id="donor-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t.donatePage.fullNamePlaceholder}
                    className="input-field"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="donor-phone" className="block text-xs font-medium text-[#485951] mb-1">
                      {lang === 'hi' ? 'मोबाइल / व्हाट्सएप' : 'Mobile / WhatsApp'}
                    </label>
                    <input
                      id="donor-phone"
                      type="tel"
                      inputMode="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder={t.donatePage.phonePlaceholder}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label htmlFor="donor-email" className="block text-xs font-medium text-[#485951] mb-1">
                      {lang === 'hi' ? 'ईमेल' : 'Email'}
                    </label>
                    <input
                      id="donor-email"
                      type="email"
                      inputMode="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t.donatePage.emailPlaceholder}
                      className="input-field"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="donor-pan" className="block text-xs font-medium text-[#485951] mb-1">
                    {t.donatePage.panLabel}
                  </label>
                  <input
                    id="donor-pan"
                    type="text"
                    maxLength={10}
                    value={pan}
                    onChange={(e) => setPan(e.target.value.toUpperCase())}
                    placeholder="ABCDE1234F"
                    className="input-field font-mono uppercase"
                  />
                </div>
              </div>
            )}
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
              <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
            )}
            <span>
              {submitting
                ? t.donatePage.creatingOrder
                : `${t.donatePage.proceedBtn} ${displayAmountLabel}`}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};
