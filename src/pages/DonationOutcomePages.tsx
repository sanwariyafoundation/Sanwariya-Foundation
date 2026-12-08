import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Download, RefreshCw } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { formatDateTime, formatInrFromPaise } from '../utils/format';

interface DonationStatusResponse {
  receiptNumber: string;
  status: 'pending' | 'verified' | 'failed' | 'refunded';
  amountPaise: number;
  currency: string;
  donorDisplayName: string;
  isAnonymous: boolean;
  campaignTitle: string;
  campaignSlug: string | null;
  paymentGateway: string;
  gatewayOrderId: string | null;
  gatewayPaymentId: string | null;
  createdAt: string;
  verifiedAt: string | null;
  receipt: {
    orgName: string;
    receiptNumber: string;
    donationDate: string;
    donorName: string;
    amountPaise: number;
    campaignTitle: string;
    transactionRef: string;
    paymentMethod: string;
    verificationStatus: string;
    taxExemptionVerified: boolean;
    taxExemptionNote: string;
    legalRegistrationSummary: string;
  } | null;
}

function useDonationLookup() {
  const { queryParams } = useRouter();
  const ref = queryParams.get('ref') || '';
  const token = queryParams.get('token') || '';
  const [record, setRecord] = useState<DonationStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    if (!ref || !token) {
      setError('Missing receipt reference.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/donations/status/${encodeURIComponent(ref)}?token=${encodeURIComponent(token)}`
      );
      const json = (await res.json()) as DonationStatusResponse & { error?: string };
      if (!res.ok) throw new Error(json.error || 'Could not verify donation status.');
      setRecord(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lookup failed.');
    } finally {
      setLoading(false);
    }
  }, [ref, token]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  return { record, loading, error, refreshStatus: fetchStatus };
}

function downloadHtmlReceipt(record: DonationStatusResponse, orgName: string, customLogoUrl?: string) {
  const r = record.receipt;
  const resolvedLogoSrc = customLogoUrl
    ? (customLogoUrl.startsWith('http') ? customLogoUrl : `${window.location.origin}${customLogoUrl}`)
    : `${window.location.origin}/assets/branding/sanwariya-foundation-logo.png`;
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Donation Receipt ${record.receiptNumber} - ${orgName}</title>
<style>
  body { font-family: Arial, sans-serif; background: #faf7f2; color: #1c1917; padding: 32px; }
  .box { max-width: 680px; margin: 0 auto; background: #fff; border: 1px solid #d5cdbf; border-top: 5px solid #063582; border-radius: 12px; padding: 32px; }
  .header { display: flex; align-items: center; justify-content: space-between; gap: 16px; border-bottom: 2px solid #f3eee5; padding-bottom: 18px; margin-bottom: 18px; }
  h1 { margin: 0 0 4px; font-size: 21px; color: #063582; }
  .sub { color: #c2410c; font-size: 12px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
  table { width: 100%; border-collapse: collapse; margin: 20px 0; }
  td { padding: 10px 8px; border-bottom: 1px solid #eee; font-size: 14px; }
  td.label { color: #57534e; width: 42%; }
  td.val { font-weight: 600; text-align: right; color: #1c1917; }
  .note { margin-top: 20px; font-size: 12px; color: #57534e; line-height: 1.5; }
</style>
</head>
<body>
  <div class="box">
    <div class="header">
      <div>
        <h1>${r?.orgName || orgName}</h1>
        <div class="sub">Official Donation Receipt</div>
      </div>
      <img src="${resolvedLogoSrc}" alt="${orgName} Logo" style="height:68px;width:auto;object-fit:contain;" />
    </div>
    <table>
      <tr><td class="label">Receipt Number</td><td class="val">${record.receiptNumber}</td></tr>
      <tr><td class="label">Verification Status</td><td class="val">${r?.verificationStatus || 'Verified'}</td></tr>
      <tr><td class="label">Donation Date</td><td class="val">${formatDateTime(record.verifiedAt || record.createdAt)}</td></tr>
      <tr><td class="label">Donor Name</td><td class="val">${record.donorDisplayName}</td></tr>
      <tr><td class="label">Contribution Amount</td><td class="val">${formatInrFromPaise(record.amountPaise)}</td></tr>
      <tr><td class="label">Campaign / Fund</td><td class="val">${record.campaignTitle}</td></tr>
      <tr><td class="label">Transaction Reference</td><td class="val">${record.gatewayPaymentId || record.gatewayOrderId || '-'}</td></tr>
      <tr><td class="label">Payment Method</td><td class="val">${r?.paymentMethod || record.paymentGateway}</td></tr>
    </table>
    <div class="note">
      ${r?.legalRegistrationSummary ? `<p>${r.legalRegistrationSummary}</p>` : ''}
      <p>${r?.taxExemptionNote || 'This receipt acknowledges a verified contribution to Sanwariya Foundation.'}</p>
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${record.receiptNumber}-receipt.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const DonationSuccessPage: React.FC = () => {
  const { navigate, queryParams } = useRouter();
  const { data } = useSiteData();
  const { t } = useLanguage();
  const { record, loading, error } = useDonationLookup();
  const orgName = data?.settings.org_name || t.orgName;
  const token = queryParams.get('token') || '';

  if (loading) {
    return (
      <div className="container-site py-16 text-sm text-[#57534E]">
        {t.outcomes.verifying}
      </div>
    );
  }

  if (error || !record) {
    return (
      <div className="container-site py-16 text-center space-y-4">
        <h1 className="heading-section">{t.outcomes.receiptUnavailable}</h1>
        <p className="text-sm text-[#57534E]">{error}</p>
        <button type="button" onClick={() => navigate('/')} className="btn-primary">
          {t.outcomes.returnHome}
        </button>
      </div>
    );
  }

  if (record.status !== 'verified') {
    return (
      <div className="container-site py-16 text-center space-y-4">
        <Clock className="w-10 h-10 text-[#B45309] mx-auto" />
        <h1 className="heading-section">{t.outcomes.pendingTitle}</h1>
        <p className="text-sm text-[#57534E] max-w-lg mx-auto">{t.outcomes.pendingDesc}</p>
        <button type="button" onClick={() => navigate('/donate')} className="btn-primary">
          {t.outcomes.returnHome}
        </button>
      </div>
    );
  }

  return (
    <div className="py-12 bg-[#FAF7F2] min-h-[70vh]">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="card-surface p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4 border-b border-[#F3EEE5] pb-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-[#063582] shrink-0 mt-1" />
              <div>
                <p className="section-kicker">{t.outcomes.verifiedBadge}</p>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917]">
                  {t.outcomes.thankYouTitle}
                </h1>
              </div>
            </div>
            <BrandMark
              logoUrl={data?.settings.logo_url}
              orgName={orgName}
              variant="full"
              size="md"
            />
          </div>

          <dl className="divide-y divide-[#F3EEE5] text-sm">
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#57534E]">{t.outcomes.receiptNo}</dt>
              <dd className="font-mono font-semibold text-[#1C1917]">{record.receiptNumber}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#57534E]">{t.outcomes.donorName}</dt>
              <dd className="font-medium text-[#1C1917]">
                {record.donorDisplayName}
                {record.isAnonymous ? ` ${t.outcomes.anonTag}` : ''}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#57534E]">{t.outcomes.amountVerified}</dt>
              <dd className="font-mono text-lg font-semibold text-[#063582] tabular-nums">
                {formatInrFromPaise(record.amountPaise)}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#57534E]">{t.outcomes.campaignLabel}</dt>
              <dd className="font-medium text-[#1C1917] text-right">{record.campaignTitle}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#57534E]">{t.outcomes.txRef}</dt>
              <dd className="font-mono text-xs text-[#1C1917]">
                {record.gatewayPaymentId || record.gatewayOrderId || '-'}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#57534E]">{t.outcomes.statusLabel}</dt>
              <dd className="font-semibold text-[#15803D]">{t.outcomes.statusVerified}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#57534E]">{t.outcomes.dateLabel}</dt>
              <dd className="text-[#1C1917]">{formatDateTime(record.verifiedAt || record.createdAt)}</dd>
            </div>
          </dl>

          {record.receipt?.taxExemptionNote && (
            <p className="text-xs text-[#57534E] bg-[#FAF7F2] border border-[#E6DFD3] rounded-lg p-3.5">
              {record.receipt.taxExemptionNote}
            </p>
          )}

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-2">
            <a
              href={`/api/donations/status/${encodeURIComponent(record.receiptNumber)}/pdf?token=${encodeURIComponent(token)}`}
              className="btn-primary"
            >
              <Download className="w-4 h-4" /> Download PDF Receipt
            </a>
            <button
              type="button"
              onClick={() => downloadHtmlReceipt(record, orgName, data?.settings.logo_url)}
              className="btn-secondary"
            >
              <Download className="w-4 h-4" /> {t.outcomes.downloadReceipt} (HTML)
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="btn-secondary"
            >
              {t.outcomes.returnHome}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const DonationPendingPage: React.FC = () => {
  const { navigate, queryParams } = useRouter();
  const { t } = useLanguage();
  const { record, loading, refreshStatus } = useDonationLookup();
  const ref = queryParams.get('ref') || '';
  const token = queryParams.get('token') || '';

  useEffect(() => {
    if (record?.status === 'verified' && ref && token) {
      navigate(`/donate/success?ref=${encodeURIComponent(ref)}&token=${encodeURIComponent(token)}`);
    } else if (record?.status === 'failed' && ref && token) {
      navigate(`/donate/failed?ref=${encodeURIComponent(ref)}&token=${encodeURIComponent(token)}`);
    }
  }, [record?.status, ref, token, navigate]);

  return (
    <div className="py-16 bg-[#FAF7F2] min-h-[65vh]">
      <div className="max-w-xl mx-auto px-4">
        <div className="card-surface p-6 sm:p-8 text-center space-y-4">
          <Clock className="w-10 h-10 text-[#B45309] mx-auto" />
          <h1 className="heading-section">{t.outcomes.pendingTitle}</h1>
          <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
            {t.outcomes.pendingDesc}
            {record ? ` (${record.receiptNumber})` : ''}
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void refreshStatus()}
              className="btn-primary"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{loading ? t.outcomes.checking : t.outcomes.checkStatus}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="btn-secondary"
            >
              {t.outcomes.returnHome}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const DonationFailedPage: React.FC = () => {
  const { navigate } = useRouter();
  const { t } = useLanguage();
  const { record } = useDonationLookup();

  return (
    <div className="py-16 bg-[#FAF7F2] min-h-[65vh]">
      <div className="max-w-xl mx-auto px-4">
        <div className="card-surface p-6 sm:p-8 text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-[#B91C1C] mx-auto" />
          <h1 className="heading-section">{t.outcomes.failedTitle}</h1>
          <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
            {t.outcomes.failedDesc}
            {record ? ` (${record.receiptNumber})` : ''}
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
            <button type="button" onClick={() => navigate('/donate')} className="btn-primary">
              {t.outcomes.retryBtn}
            </button>
            <button type="button" onClick={() => navigate('/contact')} className="btn-secondary">
              {t.outcomes.contactSupport}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
