import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { isSafeMediaUrl } from '../utils/format';
import { BrandMark } from './BrandMark';
import { trackAnalyticsEvent } from '../utils/analyticsClient';
import { setDonatePrefill } from '../utils/donateNav';

export const Footer: React.FC = () => {
  const { navigate } = useRouter();
  const { data } = useSiteData();
  const { lang, t } = useLanguage();
  const settings = data?.settings;

  const orgName =
    lang === 'hi' && (!settings?.org_name || settings.org_name === 'Sanwariya Foundation')
      ? t.orgName
      : settings?.org_name || t.orgName;

  const socialEntries = Object.entries(settings?.social_links || {}).filter(([, url]) =>
    isSafeMediaUrl(url)
  );

  const hasContactDetails = Boolean(
    settings?.contact_phone || settings?.contact_email || settings?.office_address
  );

  const go = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    if (path === '/donate') {
      setDonatePrefill(undefined);
    }
    navigate(path);
  };

  return (
    <footer className="bg-[#113B2B] text-[#EBF5EE] border-t border-[#1C5540] pb-20 sm:pb-0">
      <div className="container-site py-10 sm:py-12 lg:py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Column 1: Organization */}
          <div className="lg:col-span-4 space-y-3.5">
            <a
              href="/"
              onClick={(e) => go(e, '/')}
              aria-label={orgName}
              className="inline-flex items-center bg-white rounded-xl px-4 py-2.5 border border-[#DCE6DF] shadow-xs hover:bg-[#F4F8F5] transition-colors"
            >
              <BrandMark logoUrl={settings?.logo_url} orgName={orgName} variant="full" size="lg" />
            </a>
            <p className="text-xs font-semibold tracking-wide text-[#F0C869]">
              {t.sections.heroTagline}
            </p>
            <p className="text-sm text-[#D1E3D8] leading-relaxed max-w-xs">
              {t.footer.description}
            </p>
            {settings?.legal_registration_summary && (
              <p className="text-xs text-[#B7D0C2] pt-2.5 border-t border-[#1D543F] max-w-xs leading-relaxed">
                {settings.legal_registration_summary}
              </p>
            )}
            {hasContactDetails && (
              <div className="space-y-1.5 text-xs text-[#D1E3D8] pt-1">
                {settings?.contact_phone && (
                  <p>
                    <a
                      href={`tel:${settings.contact_phone}`}
                      className="inline-flex items-center min-h-[32px] hover:text-white transition-colors"
                    >
                      {settings.contact_phone}
                    </a>
                  </p>
                )}
                {settings?.contact_email && (
                  <p>
                    <a
                      href={`mailto:${settings.contact_email}`}
                      className="inline-flex items-center min-h-[32px] hover:text-white break-all transition-colors"
                    >
                      {settings.contact_email}
                    </a>
                  </p>
                )}
                {settings?.office_address && (
                  <p className="text-[#B7D0C2] leading-relaxed">{settings.office_address}</p>
                )}
              </div>
            )}
            {socialEntries.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {socialEntries.map(([network, url]) => (
                  <a
                    key={network}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackAnalyticsEvent('external_link_click', {
                        metadata: { link_type: 'social', link_domain: network },
                      })
                    }
                    className="text-xs font-medium capitalize text-[#F0C869] hover:text-white underline underline-offset-4 py-1"
                  >
                    {network}
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Column 2: Quick Links */}
          <div className="lg:col-span-2">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-white mb-3">
              {t.footer.quickLinks}
            </h3>
            <ul className="space-y-1 text-sm text-[#D1E3D8]">
              {[
                { label: t.nav.home, path: '/' },
                { label: t.nav.about, path: '/about' },
                { label: t.nav.campaigns, path: '/campaigns' },
                { label: t.nav.programs, path: '/programs' },
                { label: t.nav.impact, path: '/our-impact' },
                { label: t.nav.gallery, path: '/gallery' },
                { label: t.nav.contact, path: '/contact' },
              ].map((item) => (
                <li key={item.path}>
                  <a
                    href={item.path}
                    onClick={(e) => go(e, item.path)}
                    className="inline-flex items-center min-h-[36px] hover:text-white transition-colors"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Get Involved */}
          <div className="lg:col-span-3">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-white mb-3">
              {t.sections.getInvolved}
            </h3>
            <ul className="space-y-1 text-sm text-[#D1E3D8]">
              <li>
                <a
                  href="/donate"
                  onClick={(e) => go(e, '/donate')}
                  className="inline-flex items-center min-h-[36px] text-[#F0C869] font-semibold hover:text-white transition-colors"
                >
                  {t.nav.donateNow}
                </a>
              </li>
              <li>
                <a
                  href="/volunteer"
                  onClick={(e) => go(e, '/volunteer')}
                  className="inline-flex items-center min-h-[36px] hover:text-white transition-colors"
                >
                  {t.sections.volunteerHeading}
                </a>
              </li>
              <li>
                <a
                  href="/verify-receipt"
                  onClick={(e) => go(e, '/verify-receipt')}
                  className="inline-flex items-center min-h-[36px] hover:text-white transition-colors"
                >
                  {t.nav.verifyReceipt}
                </a>
              </li>
              <li>
                <a
                  href="/financial-transparency"
                  onClick={(e) => go(e, '/financial-transparency')}
                  className="inline-flex items-center min-h-[36px] hover:text-white transition-colors"
                >
                  {t.footer.transparency}
                </a>
              </li>
              <li>
                <a
                  href="/faq"
                  onClick={(e) => go(e, '/faq')}
                  className="inline-flex items-center min-h-[36px] hover:text-white transition-colors"
                >
                  FAQs
                </a>
              </li>
              <li>
                <a
                  href="/admin"
                  onClick={(e) => go(e, '/admin')}
                  className="inline-flex items-center min-h-[36px] hover:text-white transition-colors"
                >
                  {t.footer.adminLink}
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Legal & Policies */}
          <div className="lg:col-span-3">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-white mb-3">
              {t.footer.legalPolicies}
            </h3>
            <ul className="space-y-1 text-xs sm:text-sm text-[#D1E3D8]">
              {[
                { label: t.trust.links.privacy, path: '/privacy-policy' },
                { label: t.trust.links.terms, path: '/terms-and-conditions' },
                { label: t.trust.links.donationPolicy, path: '/donation-policy' },
                { label: t.trust.links.refund, path: '/refund-policy' },
                { label: t.trust.links.transparencyPolicy, path: '/transparency-policy' },
                { label: t.trust.links.grievancePolicy, path: '/grievance-policy' },
                { label: t.trust.links.disclaimer, path: '/disclaimer' },
              ].map((item) => (
                <li key={item.path}>
                  <a
                    href={item.path}
                    onClick={(e) => go(e, item.path)}
                    className="inline-flex items-center min-h-[34px] hover:text-white transition-colors"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
              <li>
                <a
                  href="/policies"
                  onClick={(e) => go(e, '/policies')}
                  className="inline-flex items-center min-h-[36px] text-[#F0C869] font-medium hover:underline"
                >
                  {t.trust.links.allPolicies} →
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Quiet Copyright & Mission Bar */}
        <div className="mt-8 pt-5 border-t border-[#1D543F] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#B7D0C2]">
          <p>
            © {new Date().getFullYear()} {orgName}. {t.footer.rights} · {t.sections.madeWithCompassion}
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <a href="/cookie-policy" onClick={(e) => go(e, '/cookie-policy')} className="hover:text-white py-1">
              {t.trust.links.cookiePolicy}
            </a>
            <a href="/accessibility" onClick={(e) => go(e, '/accessibility')} className="hover:text-white py-1">
              {t.trust.links.accessibility}
            </a>
            <a href="/verify-receipt" onClick={(e) => go(e, '/verify-receipt')} className="hover:text-white py-1">
              {t.nav.verifyReceipt}
            </a>
            <a href="/admin" onClick={(e) => go(e, '/admin')} className="hover:text-white py-1">
              {t.footer.adminLink}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
