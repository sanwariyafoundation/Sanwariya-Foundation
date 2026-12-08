import React, { Suspense, lazy, useEffect } from 'react';
import { Heart } from 'lucide-react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { RouterProvider, useRouter } from './context/RouterContext';
import { SiteDataProvider, useSiteData } from './context/SiteDataContext';
import { HomePage } from './pages/HomePage';

const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);
const CampaignsListPage = lazy(() =>
  import('./pages/CampaignsPages').then((m) => ({ default: m.CampaignsListPage }))
);
const CampaignDetailPage = lazy(() =>
  import('./pages/CampaignsPages').then((m) => ({ default: m.CampaignDetailPage }))
);
const DonatePage = lazy(() =>
  import('./pages/DonatePage').then((m) => ({ default: m.DonatePage }))
);
const DonationSuccessPage = lazy(() =>
  import('./pages/DonationOutcomePages').then((m) => ({ default: m.DonationSuccessPage }))
);
const DonationPendingPage = lazy(() =>
  import('./pages/DonationOutcomePages').then((m) => ({ default: m.DonationPendingPage }))
);
const DonationFailedPage = lazy(() =>
  import('./pages/DonationOutcomePages').then((m) => ({ default: m.DonationFailedPage }))
);
const PoliciesDirectoryPage = lazy(() =>
  import('./pages/PoliciesPages').then((m) => ({ default: m.PoliciesDirectoryPage }))
);
const PolicyDetailPage = lazy(() =>
  import('./pages/PoliciesPages').then((m) => ({ default: m.PolicyDetailPage }))
);
const AboutPage = lazy(() =>
  import('./pages/SecondaryPages').then((m) => ({ default: m.AboutPage }))
);
const MissionVisionPage = lazy(() =>
  import('./pages/SecondaryPages').then((m) => ({ default: m.MissionVisionPage }))
);
const OurWorkPage = lazy(() =>
  import('./pages/SecondaryPages').then((m) => ({ default: m.OurWorkPage }))
);
const ContactPage = lazy(() =>
  import('./pages/SecondaryPages').then((m) => ({ default: m.ContactPage }))
);
const FaqPage = lazy(() =>
  import('./pages/SecondaryPages').then((m) => ({ default: m.FaqPage }))
);
const FinancialTransparencyPage = lazy(() =>
  import('./pages/SecondaryPages').then((m) => ({ default: m.FinancialTransparencyPage }))
);

const PUBLIC_DOCUMENT_SLUGS = new Set([
  'privacy-policy',
  'terms-and-conditions',
  'refund-policy',
  'donation-policy',
  'transparency-policy',
  'disclaimer',
  'cookie-policy',
  'grievance-policy',
  'volunteer-policy',
  'child-safeguarding',
  'photo-consent',
  'receipt-policy',
  'data-retention',
  'accessibility',
  'volunteer-application-form',
  'volunteer-conduct-acknowledgement',
  'photo-video-consent-form',
]);

function RouteFallback() {
  return (
    <div className="container-site py-16 text-center text-sm text-[#57534E]">
      Loading...
    </div>
  );
}

function RouteContent() {
  const { pathname, navigate } = useRouter();
  const { data } = useSiteData();
  const { lang, t } = useLanguage();

  // Dynamic SEO <title>, <meta name="description">, and canonical URL per route & language
  useEffect(() => {
    const org =
      lang === 'hi' && (!data?.settings.org_name || data.settings.org_name === 'Sanwariya Foundation')
        ? t.orgName
        : data?.settings.org_name || t.orgName;
    const defaultDesc =
      data?.settings.seo_description &&
      !data.settings.seo_description.startsWith('Support Sanwariya Foundation in community welfare')
        ? data.settings.seo_description
        : 'Support Sanwariya Foundation in stray dog feeding, animal rescue, Gau Seva, and grassroots community support across India.';

    let title =
      data?.settings.seo_title &&
      data.settings.seo_title !== 'Sanwariya Foundation' &&
      data.settings.seo_title !== 'Sanwariya Foundation – Community Welfare & Transparent Giving'
        ? data.settings.seo_title
        : `${org} | Together for a Better Tomorrow`;
    if (pathname === '/about') title = `${t.nav.about} – ${org}`;
    else if (pathname === '/mission-vision') title = `${t.about.heading} – ${org}`;
    else if (pathname === '/our-work') title = `${t.nav.causes} – ${org}`;
    else if (pathname === '/campaigns') title = `${t.nav.campaigns} – ${org}`;
    else if (pathname === '/donate') title = `${t.nav.donateNow} – ${org}`;
    else if (pathname === '/donate/success') title = `${t.outcomes.thankYouTitle} – ${org}`;
    else if (pathname === '/donate/pending') title = `${t.outcomes.pendingTitle} – ${org}`;
    else if (pathname === '/donate/failed') title = `${t.outcomes.failedTitle} – ${org}`;
    else if (pathname === '/contact') title = `${t.nav.contact} – ${org}`;
    else if (pathname === '/faq') title = `${t.faq.heading} – ${org}`;
    else if (pathname === '/financial-transparency') title = `${t.transparencyPage.heading} – ${org}`;
    else if (pathname === '/policies') title = `${t.footer.legalPolicies} – ${org}`;
    else if (pathname === '/privacy-policy') title = `${t.trust.links.privacy} – ${org}`;
    else if (pathname === '/terms-and-conditions') title = `${t.trust.links.terms} – ${org}`;
    else if (pathname === '/refund-policy') title = `${t.trust.links.refund} – ${org}`;
    else if (pathname === '/donation-policy') title = `${t.trust.links.donationPolicy} – ${org}`;
    else if (pathname === '/transparency-policy') title = `${t.trust.links.transparencyPolicy} – ${org}`;
    else if (pathname === '/disclaimer') title = `${t.trust.links.disclaimer} – ${org}`;
    else if (pathname === '/cookie-policy') title = `${t.trust.links.cookiePolicy} – ${org}`;
    else if (pathname === '/grievance-policy') title = `${t.trust.links.grievancePolicy} – ${org}`;
    else if (pathname === '/volunteer-policy') title = `${t.trust.links.volunteerPolicy} – ${org}`;
    else if (pathname === '/child-safeguarding') title = `${t.trust.links.childSafeguarding} – ${org}`;
    else if (pathname === '/photo-consent') title = `${t.trust.links.photoConsent} – ${org}`;
    else if (pathname === '/receipt-policy') title = `${t.trust.links.receiptPolicy} – ${org}`;
    else if (pathname === '/data-retention') title = `${t.trust.links.dataRetention} – ${org}`;
    else if (pathname === '/accessibility') title = `${t.trust.links.accessibility} – ${org}`;
    else if (pathname.startsWith('/admin')) title = `Admin Console – ${org}`;

    if (!pathname.startsWith('/campaigns/')) {
      document.title = title;
    }

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', defaultDesc);
    }

    const canonical = document.querySelector('link[rel="canonical"]');
    const origin = (data?.settings.website_domain || window.location.origin).replace(/\/$/, '');
    if (canonical) {
      canonical.setAttribute('href', `${origin}${pathname}`);
    } else {
      const link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      link.setAttribute('href', `${origin}${pathname}`);
      document.head.appendChild(link);
    }
  }, [pathname, data, lang, t]);

  // Independent Admin Dashboard Layout
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return (
      <Suspense fallback={<RouteFallback />}>
        <AdminPage />
      </Suspense>
    );
  }

  const renderPage = () => {
    if (pathname === '/' || pathname === '') return <HomePage />;
    if (pathname === '/about') return <AboutPage />;
    if (pathname === '/mission-vision') return <MissionVisionPage />;
    if (pathname === '/our-work') return <OurWorkPage />;
    if (pathname === '/campaigns') return <CampaignsListPage />;
    if (pathname.startsWith('/campaigns/')) {
      const slug = decodeURIComponent(pathname.slice('/campaigns/'.length));
      return <CampaignDetailPage slug={slug} />;
    }
    if (pathname === '/donate') return <DonatePage />;
    if (pathname === '/donate/success') return <DonationSuccessPage />;
    if (pathname === '/donate/pending') return <DonationPendingPage />;
    if (pathname === '/donate/failed') return <DonationFailedPage />;
    if (pathname === '/contact') return <ContactPage />;
    if (pathname === '/faq') return <FaqPage />;
    if (pathname === '/financial-transparency') return <FinancialTransparencyPage />;
    if (pathname === '/policies') return <PoliciesDirectoryPage />;
    const cleanSlug = pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
    if (PUBLIC_DOCUMENT_SLUGS.has(cleanSlug)) {
      return <PolicyDetailPage slug={cleanSlug} />;
    }

    return (
      <div className="container-site py-20 text-center space-y-4">
        <h1 className="heading-section">
          {lang === 'hi' ? 'पेज नहीं मिला' : 'Page Not Found'}
        </h1>
        <p className="text-sm text-[#57534E]">
          {lang === 'hi'
            ? 'आप जिस पेज को खोज रहे हैं वह उपलब्ध नहीं है।'
            : 'The page you requested does not exist on Sanwariya Foundation.'}
        </p>
        <button type="button" onClick={() => navigate('/')} className="btn-primary">
          {lang === 'hi' ? 'होमपेज पर जाएँ' : 'Return to Homepage'}
        </button>
      </div>
    );
  };

  const showMobileStickyDonate = !pathname.startsWith('/donate');

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#1C1917]">
      <Header />
      <main className="flex-1">
        <Suspense fallback={<RouteFallback />}>{renderPage()}</Suspense>
      </main>
      <Footer />

      {showMobileStickyDonate && (
        <div className="sm:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/98 border-t border-[#E6DFD3] px-4 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(28,25,23,0.08)]">
          <a
            href="/donate"
            onClick={(e) => {
              e.preventDefault();
              navigate('/donate');
            }}
            className="btn-primary w-full !min-h-[44px]"
          >
            <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
            <span>{t.nav.donateNow}</span>
          </a>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <RouterProvider>
        <SiteDataProvider>
          <RouteContent />
        </SiteDataProvider>
      </RouterProvider>
    </LanguageProvider>
  );
}
