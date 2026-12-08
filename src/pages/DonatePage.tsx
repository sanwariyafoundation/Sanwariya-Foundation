import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { getLocalizedCampaign } from '../i18n/campaignCopy';
import { formatInrRupees } from '../utils/format';

const PRESET_AMOUNTS = [100, 200, 500, 1000];

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (resp: unknown) => void) => void;
    };
  }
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

interface PendingOrderState {
  mode: 'razorpay' | 'sandbox';
  orderId: string;
  receiptNumber: string;
  accessToken: string;
  amountPaise: number;
  campaignTitle: string;
}

export const DonatePage: React.FC = () => {
  const { queryParams, navigate } = useRouter();
  const { data, refresh } = useSiteData();
  const { lang, t } = useLanguage();

  const campaigns = data?.campaigns || [];
  const settings = data?.settings;
  const paymentConfig = data?.paymentConfig;

  const initialCampaignParam = queryParams.get('campaign') || '';
  const initialAmountParam = Number(queryParams.get('amount') || '');

  const [selectedCampaignId, setSelectedCampaignId] = useState<string>('');
  const [amountRupees, setAmountRupees] = useState<number>(
    Number.isFinite(initialAmountParam) && initialAmountParam >= 10 ? initialAmountParam : 500
  );
  const [customAmount, setCustomAmount] = useState<string>(
    Number.isFinite(initialAmountParam) &&
      initialAmountParam >= 10 &&
      !PRESET_AMOUNTS.includes(initialAmountParam)
      ? String(initialAmountParam)
      : ''
  );

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [showPan, setShowPan] = useState(false);
  const [pan, setPan] = useState('');
  const [message, setMessage] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sandboxOrder, setSandboxOrder] = useState<PendingOrderState | null>(null);

  useEffect(() => {
    if (!initialCampaignParam || campaigns.length === 0) return;
    const match = campaigns.find(
      (c) => String(c.id) === initialCampaignParam || c.slug === initialCampaignParam
    );
    if (match) {
      setSelectedCampaignId(String(match.id));
    }
  }, [initialCampaignParam, campaigns]);

  const effectiveAmount = customAmount.trim() !== '' ? Number(customAmount) : amountRupees;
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
    setError(null);

    if (!Number.isFinite(effectiveAmount) || effectiveAmount < 10) {
      setError(t.donatePage.errors.minAmount);
      return;
    }
    if (fullName.trim().length < 2) {
      setError(t.donatePage.errors.invalidName);
      return;
    }
    if (phone.replace(/[\s\-+()]/g, '').length < 7) {
      setError(t.donatePage.errors.invalidPhone);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError(t.donatePage.errors.invalidEmail);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/donations/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaignId: selectedCampaignId ? Number(selectedCampaignId) : null,
          amountRupees: effectiveAmount,
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          address: address.trim(),
          pan: showPan ? pan.trim() : '',
          message: message.trim(),
          isAnonymous,
        }),
      });

      const orderData = (await res.json()) as {
        error?: string;
        mode?: 'razorpay' | 'sandbox';
        keyId?: string;
        orderId?: string;
        receiptNumber?: string;
        accessToken?: string;
        amountPaise?: number;
        campaignTitle?: string;
        donorPrefill?: { name: string; email: string; contact: string };
      };

      if (!res.ok || !orderData.orderId || !orderData.receiptNumber || !orderData.accessToken) {
        throw new Error(orderData.error || t.donatePage.errors.generic);
      }

      if (orderData.mode === 'razorpay' && orderData.keyId) {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          throw new Error(t.donatePage.errors.generic);
        }

        const rzp = new window.Razorpay({
          key: orderData.keyId,
          amount: orderData.amountPaise,
          currency: 'INR',
          name: settings?.org_name || t.orgName,
          description: selectedCampaignLabel,
          order_id: orderData.orderId,
          prefill: orderData.donorPrefill,
          theme: { color: settings?.primary_color || '#063582' },
          handler: async (resp: Record<string, string>) => {
            setVerifying(true);
            try {
              const verifyRes = await fetch('/api/donations/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  orderId: orderData.orderId,
                  paymentId: resp.razorpay_payment_id,
                  signature: resp.razorpay_signature,
                  accessToken: orderData.accessToken,
                }),
              });
              const vJson = (await verifyRes.json()) as {
                status?: string;
                receiptNumber?: string;
                accessToken?: string;
              };
              if (!verifyRes.ok) {
                navigate(
                  `/donate/failed?ref=${encodeURIComponent(orderData.receiptNumber!)}&token=${encodeURIComponent(orderData.accessToken!)}`
                );
                return;
              }
              await refresh();
              if (vJson.status === 'verified') {
                navigate(
                  `/donate/success?ref=${encodeURIComponent(vJson.receiptNumber!)}&token=${encodeURIComponent(vJson.accessToken!)}`
                );
              } else {
                navigate(
                  `/donate/pending?ref=${encodeURIComponent(orderData.receiptNumber!)}&token=${encodeURIComponent(orderData.accessToken!)}`
                );
              }
            } finally {
              setVerifying(false);
            }
          },
          modal: {
            ondismiss: () => {
              navigate(
                `/donate/pending?ref=${encodeURIComponent(orderData.receiptNumber!)}&token=${encodeURIComponent(orderData.accessToken!)}`
              );
            },
          },
        });

        rzp.on('payment.failed', async () => {
          await fetch('/api/donations/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orderId: orderData.orderId,
              accessToken: orderData.accessToken,
              sandboxOutcome: 'failed',
            }),
          });
          navigate(
            `/donate/failed?ref=${encodeURIComponent(orderData.receiptNumber!)}&token=${encodeURIComponent(orderData.accessToken!)}`
          );
        });

        rzp.open();
      } else {
        setSandboxOrder({
          mode: 'sandbox',
          orderId: orderData.orderId,
          receiptNumber: orderData.receiptNumber,
          accessToken: orderData.accessToken,
          amountPaise: orderData.amountPaise || Math.round(effectiveAmount * 100),
          campaignTitle: selectedCampaignLabel,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.donatePage.errors.generic);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSandboxComplete = async (outcome: 'success' | 'failed' | 'pending') => {
    if (!sandboxOrder) return;
    setVerifying(true);
    setError(null);
    try {
      const res = await fetch('/api/donations/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: sandboxOrder.orderId,
          accessToken: sandboxOrder.accessToken,
          sandboxOutcome: outcome,
          method: 'Sandbox Test Payment',
        }),
      });
      const json = (await res.json()) as {
        status?: string;
        receiptNumber?: string;
        accessToken?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || t.donatePage.errors.generic);

      await refresh();

      const targetRef = encodeURIComponent(json.receiptNumber || sandboxOrder.receiptNumber);
      const targetToken = encodeURIComponent(json.accessToken || sandboxOrder.accessToken);
      if (json.status === 'verified') {
        navigate(`/donate/success?ref=${targetRef}&token=${targetToken}`);
      } else if (json.status === 'failed') {
        navigate(`/donate/failed?ref=${targetRef}&token=${targetToken}`);
      } else {
        navigate(`/donate/pending?ref=${targetRef}&token=${targetToken}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.donatePage.errors.generic);
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="bg-[#FAF7F2] min-h-[75vh]">
      <section className="bg-white border-b border-[#E6DFD3] py-8 sm:py-10">
        <div className="container-site space-y-4">
          {selectedCampaign && (
            <button
              type="button"
              onClick={() => navigate(`/campaigns/${selectedCampaign.slug}`)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#57534E] hover:text-[#1C1917] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t.donatePage.backToCampaign}</span>
            </button>
          )}

          <div className="max-w-2xl space-y-1.5">
            <h1 className="heading-page">{t.donatePage.title}</h1>
            <p className="text-sm sm:text-base text-[#57534E]">{t.donatePage.subtitle}</p>
          </div>

          <ol className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs font-medium">
            {t.donatePage.steps.map((stepLabel, idx) => {
              const active = sandboxOrder ? idx === 3 : idx <= 2;
              return (
                <li
                  key={stepLabel}
                  className={`px-3 py-2 rounded-lg border text-center ${
                    active
                      ? 'bg-[#FAF7F2] border-[#063582] text-[#063582] font-semibold'
                      : 'bg-white border-[#E6DFD3] text-[#78716C]'
                  }`}
                >
                  {stepLabel}
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section className="py-8 sm:py-10">
        <div className="container-site space-y-6">
          {paymentConfig?.mode === 'sandbox' && (
            <div className="bg-[#FEFCE8] border border-[#FDE047] rounded-xl p-4 flex items-start gap-3 text-xs sm:text-sm text-[#713F12]">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[#A16207]" />
              <div>
                <p className="font-semibold">{t.donatePage.sandboxNoticeTitle}</p>
                <p className="mt-0.5">{t.donatePage.sandboxNoticeBody}</p>
              </div>
            </div>
          )}

          {sandboxOrder ? (
            <div className="card-surface p-6 sm:p-8 max-w-2xl space-y-5">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
                  {t.donatePage.sandboxConfirmTitle}
                </h2>
                <p className="mt-1 text-sm text-[#57534E]">
                  {t.donatePage.sandboxOrderDesc} <strong>{sandboxOrder.campaignTitle}</strong> (
                  <span className="font-mono">{sandboxOrder.orderId}</span>)
                </p>
              </div>

              <div className="bg-[#FAF7F2] border border-[#E6DFD3] rounded-lg p-4 flex items-center justify-between">
                <span className="text-sm text-[#57534E]">{t.donatePage.amountLabel}</span>
                <span className="font-mono text-2xl font-semibold text-[#063582] tabular-nums">
                  {formatInrRupees(sandboxOrder.amountPaise / 100)}
                </span>
              </div>

              {error && (
                <p className="text-xs sm:text-sm font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3">
                  {error}
                </p>
              )}

              <div className="space-y-3">
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => handleSandboxComplete('success')}
                  className="btn-primary w-full !min-h-[48px] !text-base sm:!text-sm"
                >
                  {verifying ? t.donatePage.verifyingPayment : t.donatePage.sandboxSuccessBtn}
                </button>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={verifying}
                    onClick={() => handleSandboxComplete('pending')}
                    className="btn-secondary w-full"
                  >
                    {t.donatePage.sandboxPendingBtn}
                  </button>
                  <button
                    type="button"
                    disabled={verifying}
                    onClick={() => handleSandboxComplete('failed')}
                    className="py-2.5 px-4 min-h-[44px] rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-sm font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                  >
                    {t.donatePage.sandboxFailBtn}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
              <div className="lg:col-span-8 space-y-5">
                {/* STEP 1: AMOUNT & CAMPAIGN */}
                <div className="card-surface p-5 sm:p-6 space-y-4">
                  <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1C1917]">
                    {t.donatePage.step1Title}
                  </h2>

                  <div>
                    <label htmlFor="donate-campaign" className="block text-sm font-medium text-[#57534E] mb-1.5">
                      {t.donatePage.step1Label}
                    </label>
                    <select
                      id="donate-campaign"
                      value={selectedCampaignId}
                      onChange={(e) => setSelectedCampaignId(e.target.value)}
                      className="input-field"
                    >
                      <option value="">{t.donatePage.generalFund}</option>
                      {campaigns.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {getLocalizedCampaign(c, lang).title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {PRESET_AMOUNTS.map((amt) => {
                      const isSelected = customAmount.trim() === '' && amountRupees === amt;
                      return (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => handleSelectPreset(amt)}
                          className={`py-3 px-3 min-h-[48px] rounded-lg text-base font-mono font-semibold tabular-nums border transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#063582] text-white border-[#063582]'
                              : 'bg-[#FAF7F2] text-[#1C1917] border-[#D5CDBF] hover:bg-[#F3EEE5]'
                          }`}
                        >
                          ₹{amt.toLocaleString('en-IN')}
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <label htmlFor="custom-amount" className="block text-sm font-medium text-[#57534E] mb-1.5">
                      {t.donatePage.customAmountLabel}
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-[#57534E]">
                        ₹
                      </span>
                      <input
                        id="custom-amount"
                        type="number"
                        inputMode="numeric"
                        min={10}
                        max={10000000}
                        step="1"
                        value={customAmount}
                        onChange={(e) => setCustomAmount(e.target.value)}
                        placeholder={t.donatePage.customAmountPlaceholder}
                        className="input-field !pl-8 font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* STEP 2: BASIC DONOR INFORMATION */}
                <div className="card-surface p-5 sm:p-6 space-y-4">
                  <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1C1917]">
                    {t.donatePage.step2Title}
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="donor-name" className="block text-xs sm:text-sm font-medium text-[#1C1917] mb-1">
                        {t.donatePage.fullNameLabel}
                      </label>
                      <input
                        id="donor-name"
                        type="text"
                        required
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={t.donatePage.fullNamePlaceholder}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label htmlFor="donor-phone" className="block text-xs sm:text-sm font-medium text-[#1C1917] mb-1">
                        {t.donatePage.phoneLabel}
                      </label>
                      <input
                        id="donor-phone"
                        type="tel"
                        inputMode="tel"
                        required
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder={t.donatePage.phonePlaceholder}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label htmlFor="donor-email" className="block text-xs sm:text-sm font-medium text-[#1C1917] mb-1">
                        {t.donatePage.emailLabel}
                      </label>
                      <input
                        id="donor-email"
                        type="email"
                        inputMode="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={t.donatePage.emailPlaceholder}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label htmlFor="donor-address" className="block text-xs sm:text-sm font-medium text-[#1C1917] mb-1">
                        {t.donatePage.cityAddressLabel}
                      </label>
                      <input
                        id="donor-address"
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder={t.donatePage.cityAddressPlaceholder}
                        className="input-field"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="donor-msg" className="block text-xs sm:text-sm font-medium text-[#1C1917] mb-1">
                      {t.donatePage.noteLabel}
                    </label>
                    <input
                      id="donor-msg"
                      type="text"
                      maxLength={240}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder={t.donatePage.notePlaceholder}
                      className="input-field"
                    />
                  </div>

                  <div className="space-y-3 pt-1">
                    <label className="flex items-start gap-3 cursor-pointer py-1">
                      <input
                        type="checkbox"
                        checked={isAnonymous}
                        onChange={(e) => setIsAnonymous(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#063582] shrink-0"
                      />
                      <span className="text-sm text-[#57534E]">{t.donatePage.anonymousLabel}</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => setShowPan((p) => !p)}
                      className="text-xs font-semibold text-[#063582] hover:underline cursor-pointer"
                    >
                      {t.donatePage.panToggle}
                    </button>

                    {showPan && (
                      <div className="max-w-xs">
                        <label htmlFor="donor-pan" className="block text-xs font-medium text-[#1C1917] mb-1">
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
                        <p className="mt-1 text-xs text-[#78716C]">{t.donatePage.panHint}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* STEP 3: AVAILABLE PAYMENT METHOD */}
                <div className="card-surface p-5 sm:p-6 space-y-3">
                  <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1C1917]">
                    {t.donatePage.step3Title}
                  </h2>
                  <div className="bg-[#FAF7F2] border border-[#E6DFD3] rounded-lg p-4 flex items-start gap-3 text-sm text-[#1C1917]">
                    <CheckCircle2 className="w-5 h-5 text-[#063582] shrink-0 mt-0.5" />
                    <span>
                      {paymentConfig?.mode === 'razorpay'
                        ? t.donatePage.paymentMethodGateway
                        : t.donatePage.paymentMethodSandbox}
                    </span>
                  </div>
                </div>
              </div>

              {/* RIGHT SUMMARY & PAY BUTTON */}
              <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
                <div className="card-surface p-5 sm:p-6 space-y-5">
                  <h2 className="font-display text-xl font-semibold text-[#1C1917]">
                    {t.donatePage.summaryTitle}
                  </h2>

                  <div className="space-y-3 text-sm border-y border-[#F3EEE5] py-4">
                    <div className="flex justify-between gap-3">
                      <span className="text-[#57534E]">{t.donatePage.designationLabel}</span>
                      <span className="font-medium text-[#1C1917] text-right">{selectedCampaignLabel}</span>
                    </div>
                    <div className="flex justify-between gap-3 pt-2 border-t border-[#F3EEE5]">
                      <span className="font-medium text-[#1C1917]">{t.donatePage.amountLabel}</span>
                      <span className="font-mono text-2xl font-semibold text-[#063582] tabular-nums">
                        {Number.isFinite(effectiveAmount) && effectiveAmount > 0
                          ? formatInrRupees(effectiveAmount)
                          : '₹0'}
                      </span>
                    </div>
                  </div>

                  {error && (
                    <p
                      role="alert"
                      className="text-xs sm:text-sm font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3"
                    >
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || verifying}
                    className="btn-primary w-full !min-h-[48px] !text-base sm:!text-sm"
                  >
                    <Lock className="w-4 h-4" />
                    <span>
                      {submitting
                        ? t.donatePage.creatingOrder
                        : verifying
                        ? t.donatePage.verifyingPayment
                        : `${t.donatePage.proceedBtn} (${
                            Number.isFinite(effectiveAmount) && effectiveAmount > 0
                              ? formatInrRupees(effectiveAmount)
                              : '₹0'
                          })`}
                    </span>
                  </button>

                  <p className="flex items-start gap-2 text-xs text-[#57534E] leading-relaxed">
                    <ShieldCheck className="w-4 h-4 text-[#063582] shrink-0 mt-0.5" />
                    <span>{t.donatePage.securityNote}</span>
                  </p>
                </div>
              </aside>
            </form>
          )}
        </div>
      </section>
    </div>
  );
};
