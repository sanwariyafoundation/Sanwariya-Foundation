import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { isSafeMediaUrl } from '../utils/format';
import { BrandMark } from './BrandMark';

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
    navigate(path);
  };

  return (
    <footer className="bg-[#18181B] text-[#E4E4E7] border-t border-[#27272A] pb-20 sm:pb-0">
      <div className="container-site py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Column 1: Official Logo & Short Foundation Description */}
          <div className="lg:col-span-4 space-y-3.5">
            <a
              href="/"
              onClick={(e) => go(e, '/')}
              aria-label={orgName}
              className="inline-flex items-center bg-[#FAF7F2] rounded-xl px-4 py-2.5 border border-white/15 shadow-xs hover:bg-white transition-colors"
            >
              <BrandMark
                logoUrl={settings?.logo_url}
                orgName={orgName}
                variant="full"
                size="lg"
              />
            </a>
            <p className="text-sm text-[#A1A1AA] leading-relaxed max-w-xs">
              {t.footer.description}
            </p>
            {settings?.legal_registration_summary && (
              <p className="text-xs text-[#A1A1AA] pt-2 border-t border-[#27272A] max-w-xs">
                {settings.legal_registration_summary}
              </p>
            )}
          </div>

          {/* Column 2: Organisation Links */}
          <div className="lg:col-span-2">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-white mb-3.5">
              {t.footer.quickLinks}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#D4D4D8]">
              <li>
                <a href="/" onClick={(e) => go(e, '/')} className="hover:text-white transition-colors">
                  {t.nav.home}
                </a>
              </li>
              <li>
                <a href="/about" onClick={(e) => go(e, '/about')} className="hover:text-white transition-colors">
                  {t.nav.about}
                </a>
              </li>
              <li>
                <a
                  href="/financial-transparency"
                  onClick={(e) => go(e, '/financial-transparency')}
                  className="hover:text-white transition-colors"
                >
                  {t.footer.transparency}
                </a>
              </li>
              <li>
                <a href="/contact" onClick={(e) => go(e, '/contact')} className="hover:text-white transition-colors">
                  {t.nav.contact}
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Causes & Campaigns */}
          <div className="lg:col-span-3">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-white mb-3.5">
              {t.footer.causesCampaigns}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#D4D4D8]">
              <li>
                <a
                  href="/our-work#animal-welfare"
                  onClick={(e) => go(e, '/our-work#animal-welfare')}
                  className="hover:text-white transition-colors"
                >
                  {t.nav.workSublinks.animalWelfare}
                </a>
              </li>
              <li>
                <a
                  href="/our-work#gau-seva"
                  onClick={(e) => go(e, '/our-work#gau-seva')}
                  className="hover:text-white transition-colors"
                >
                  {t.nav.workSublinks.gauSeva}
                </a>
              </li>
              <li>
                <a
                  href="/our-work#community-service"
                  onClick={(e) => go(e, '/our-work#community-service')}
                  className="hover:text-white transition-colors"
                >
                  {t.nav.workSublinks.communityService}
                </a>
              </li>
              <li>
                <a href="/campaigns" onClick={(e) => go(e, '/campaigns')} className="hover:text-white transition-colors">
                  {t.nav.campaigns}
                </a>
              </li>
              <li>
                <a href="/donate" onClick={(e) => go(e, '/donate')} className="hover:text-white transition-colors">
                  {t.nav.donateNow}
                </a>
              </li>
              <li>
                <a href="/faq" onClick={(e) => go(e, '/faq')} className="hover:text-white transition-colors">
                  FAQs
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Contact & Social */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-white">
              {t.footer.connect}
            </h3>
            {hasContactDetails ? (
              <div className="space-y-1.5 text-sm text-[#D4D4D8]">
                {settings?.contact_phone && (
                  <p>
                    <a href={`tel:${settings.contact_phone}`} className="hover:text-white transition-colors">
                      {settings.contact_phone}
                    </a>
                  </p>
                )}
                {settings?.contact_email && (
                  <p>
                    <a href={`mailto:${settings.contact_email}`} className="hover:text-white break-all transition-colors">
                      {settings.contact_email}
                    </a>
                  </p>
                )}
                {settings?.office_address && (
                  <p className="text-xs text-[#A1A1AA] leading-relaxed">{settings.office_address}</p>
                )}
              </div>
            ) : (
              <p className="text-sm text-[#D4D4D8]">
                <a href="/contact" onClick={(e) => go(e, '/contact')} className="text-[#FDE68A] hover:underline">
                  {t.contact.sendBtn} →
                </a>
              </p>
            )}

            {socialEntries.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {socialEntries.map(([network, url]) => (
                  <a
                    key={network}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium capitalize text-[#D4D4D8] hover:text-white underline underline-offset-4"
                  >
                    {network}
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Legal & Policies Directory Links */}
        <div className="mt-10 pt-6 border-t border-[#27272A]">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-white shrink-0 pt-0.5">
              {t.footer.legalPolicies}
            </h3>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#D4D4D8]">
              <a href="/privacy-policy" onClick={(e) => go(e, '/privacy-policy')} className="hover:text-white transition-colors">
                {t.trust.links.privacy}
              </a>
              <a href="/terms-and-conditions" onClick={(e) => go(e, '/terms-and-conditions')} className="hover:text-white transition-colors">
                {t.trust.links.terms}
              </a>
              <a href="/refund-policy" onClick={(e) => go(e, '/refund-policy')} className="hover:text-white transition-colors">
                {t.trust.links.refund}
              </a>
              <a href="/donation-policy" onClick={(e) => go(e, '/donation-policy')} className="hover:text-white transition-colors">
                {t.trust.links.donationPolicy}
              </a>
              <a href="/transparency-policy" onClick={(e) => go(e, '/transparency-policy')} className="hover:text-white transition-colors">
                {t.trust.links.transparencyPolicy}
              </a>
              <a href="/disclaimer" onClick={(e) => go(e, '/disclaimer')} className="hover:text-white transition-colors">
                {t.trust.links.disclaimer}
              </a>
              <a href="/cookie-policy" onClick={(e) => go(e, '/cookie-policy')} className="hover:text-white transition-colors">
                {t.trust.links.cookiePolicy}
              </a>
              <a href="/grievance-policy" onClick={(e) => go(e, '/grievance-policy')} className="hover:text-white transition-colors">
                {t.trust.links.grievancePolicy}
              </a>
              <a href="/volunteer-policy" onClick={(e) => go(e, '/volunteer-policy')} className="hover:text-white transition-colors">
                {t.trust.links.volunteerPolicy}
              </a>
              <a href="/child-safeguarding" onClick={(e) => go(e, '/child-safeguarding')} className="hover:text-white transition-colors">
                {t.trust.links.childSafeguarding}
              </a>
              <a href="/receipt-policy" onClick={(e) => go(e, '/receipt-policy')} className="hover:text-white transition-colors">
                {t.trust.links.receiptPolicy}
              </a>
              <a href="/policies" onClick={(e) => go(e, '/policies')} className="text-[#FDE68A] font-medium hover:underline">
                {t.trust.links.allPolicies} →
              </a>
            </div>
          </div>
        </div>

        {/* Quiet Copyright & Admin Bar */}
        <div className="mt-6 pt-5 border-t border-[#27272A] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#A1A1AA]">
          <p>
            © {new Date().getFullYear()} {orgName}. {t.footer.rights}
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <a href="/policies" onClick={(e) => go(e, '/policies')} className="hover:text-white">
              {t.footer.policies}
            </a>
            <a href="/accessibility" onClick={(e) => go(e, '/accessibility')} className="hover:text-white">
              {t.trust.links.accessibility}
            </a>
            <a href="/admin" onClick={(e) => go(e, '/admin')} className="hover:text-white">
              {t.footer.adminLink}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
