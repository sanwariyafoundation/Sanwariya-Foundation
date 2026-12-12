import React, { useState } from 'react';
import { CheckCircle2, FileCheck2, Search, XCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { formatDateShort, formatInrFromPaise } from '../utils/format';

interface VerifyResult {
  valid: boolean;
  status?: string;
  orgName?: string;
  receiptNumber?: string;
  donationDate?: string;
  amountPaise?: number;
  currency?: string;
  campaignTitle?: string;
  paymentGateway?: string;
  message?: string;
  error?: string;
}

export const VerifyReceiptPage: React.FC = () => {
  const { t } = useLanguage();
  const [receiptNumber, setReceiptNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = receiptNumber.trim();
    if (!cleaned) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch(`/api/donations/verify-receipt/${encodeURIComponent(cleaned)}`);
      const json = (await res.json()) as VerifyResult;
      setResult(json);
    } catch {
      setResult({ valid: false, error: 'Unable to check receipt right now. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#F4F8F5] min-h-[75vh]">
      <section className="bg-white border-b border-[#DCE6DF] py-7 sm:py-10">
        <div className="container-site space-y-2 max-w-2xl">
          <p className="section-kicker">{t.footer.transparency}</p>
          <h1 className="heading-page">{t.sections.verifyTitle}</h1>
          <p className="text-sm sm:text-base text-[#485951]">{t.sections.verifySubtitle}</p>
        </div>
      </section>

      <section className="py-7 sm:py-12">
        <div className="container-site max-w-2xl space-y-6">
          <form onSubmit={handleSubmit} className="card-surface p-5 sm:p-6 space-y-4">
            <label htmlFor="verify-receipt-input" className="block text-sm font-medium text-[#17241E]">
              {t.outcomes.receiptNo}
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#5B6D64] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="verify-receipt-input"
                  type="text"
                  required
                  value={receiptNumber}
                  onChange={(e) => setReceiptNumber(e.target.value)}
                  placeholder={t.sections.verifyPlaceholder}
                  className="input-field !pl-10 font-mono uppercase"
                />
              </div>
              <button type="submit" disabled={loading} className="btn-primary !min-h-[46px]">
                <FileCheck2 className="w-4 h-4" aria-hidden="true" />
                <span>{loading ? '...' : t.sections.verifyBtn}</span>
              </button>
            </div>
            <p className="text-xs text-[#5B6D64]">
              For donor privacy, receipt verification confirms only the receipt validity, date, verified amount, and campaign designation without displaying personal contact or identity details.
            </p>
          </form>

          {result && (
            <div
              role="status"
              className={`card-surface p-5 sm:p-6 space-y-4 ${
                result.valid ? 'border-[#145C43]' : 'border-[#FECACA]'
              }`}
            >
              {result.valid ? (
                <>
                  <div className="flex items-center gap-2.5 text-[#145C43]">
                    <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <h2 className="font-display text-lg font-semibold">
                      Authentic Verified Receipt
                    </h2>
                  </div>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#EAF3EC] text-sm">
                    <div>
                      <dt className="text-xs text-[#5B6D64]">Organisation</dt>
                      <dd className="font-semibold text-[#17241E]">{result.orgName}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#5B6D64]">{t.outcomes.receiptNo}</dt>
                      <dd className="font-mono font-semibold text-[#145C43]">{result.receiptNumber}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#5B6D64]">{t.outcomes.amountVerified}</dt>
                      <dd className="font-mono font-semibold text-[#17241E]">
                        {formatInrFromPaise(result.amountPaise || 0)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#5B6D64]">{t.outcomes.dateLabel}</dt>
                      <dd className="text-[#17241E]">{formatDateShort(result.donationDate || '')}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#5B6D64]">{t.outcomes.campaignLabel}</dt>
                      <dd className="text-[#17241E]">{result.campaignTitle}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#5B6D64]">Verification Method</dt>
                      <dd className="text-[#485951]">{result.paymentGateway}</dd>
                    </div>
                  </dl>
                </>
              ) : (
                <div className="flex items-start gap-2.5 text-[#B91C1C]">
                  <XCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <h2 className="font-display text-base font-semibold">
                      Receipt Not Verified
                    </h2>
                    <p className="text-sm text-[#485951] mt-1">
                      {result.message || result.error || 'No verified receipt matched that number.'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
