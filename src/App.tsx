import React, { Suspense, lazy, useEffect } from 'react';
import { FolderHeart, Heart, Home, Layers } from 'lucide-react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { RouterProvider, useRouter } from './context/RouterContext';
import { SiteDataProvider, useSiteData } from './context/SiteDataContext';
import { HomePage } from './pages/HomePage';
import { goToDonate } from './utils/donateNav';
import {
  ensureAnalyticsSession,
  flushAnalyticsEvents,
  trackAnalyticsEvent,
} from './utils/analyticsClient';
import { isExcludedAdminRoute, trackPageView } from './utils/metaPixel';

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
const DonationQrPayPage = lazy(() =>
  import('./pages/DonationQrPayPage').then((m) => ({ default: m.DonationQrPayPage }))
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
const ProgramsListPage = lazy(() =>
  import('./pages/ProgramsPages').then((m) => ({ default: m.ProgramsListPage }))
);
const ProgramDetailPage = lazy(() =>
  import('./pages/ProgramsPages').then((m) => ({ default: m.ProgramDetailPage }))
);
const GalleryPage = lazy(() =>
  import('./pages/GalleryPage').then((m) => ({ default: m.GalleryPage }))
);
const VolunteerPage = lazy(() =>
  import('./pages/VolunteerPage').then((m) => ({ default: m.VolunteerPage }))
);
const VerifyReceiptPage = lazy(() =>
  import('./pages/VerifyReceiptPage').then((m) => ({ default: m.VerifyReceiptPage }))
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
    <div className="container-site py-16 text-center text-sm text-[#485951]">
      <div className="inline-block h-6 w-6 rounded-full border-2 border-[#DCE6DF] border-t-[#145C43] animate-spin mb-2" />
      <p>Loading...</p>
    </div>
  );
}

function RouteContent() {
  const { pathname, search, navigate } = useRouter();
  const { data } = useSiteData();
  const { lang, t } = useLanguage();

  const firstPageTrackedRef = React.useRef(false);

  useEffect(() => {
    trackPageView(pathname, search);
    if (isExcludedAdminRoute(pathname)) return;
    void ensureAnalyticsSession().then(() => {
      const eventName = firstPageTrackedRef.current ? 'route_change' : 'page_view';
      firstPageTrackedRef.current = true;
      trackAnalyticsEvent(eventName, { pagePath: pathname });
    });
  }, [pathname, search]);

  useEffect(() => {
    const onPageHide = (e: PageTransitionEvent) => {
      if (isExcludedAdminRoute(window.location?.pathname || '')) return;
      trackAnalyticsEvent('page_exit', {
        pagePath: window.location?.pathname || '/',
        metadata: { is_bfcache: Boolean(e.persisted) },
        useBeacon: true,
      });
      void flushAnalyticsEvents(true);
    };
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted && !isExcludedAdminRoute(window.location?.pathname || '')) {
        trackAnalyticsEvent('page_return', {
          pagePath: window.location?.pathname || '/',
          metadata: { is_bfcache: true },
        });
      }
    };
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, []);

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
        : 'Sanwariya Foundation — Together, We Can Make a Difference. Verified charitable campaigns, stray dog feeding, Gau Seva, education, healthcare, and community welfare across India.';

    let title =
      data?.settings.seo_title &&
      data.settings.seo_title !== 'Sanwariya Foundation' &&
      data.settings.seo_title !== 'Sanwariya Foundation – Community Welfare & Transparent Giving'
        ? data.settings.seo_title
        : `${org} | Together, We Can Make a Difference.`;
    if (pathname === '/about') title = `${t.nav.about} – ${org}`;
    else if (pathname === '/mission-vision') title = `${t.about.heading} – ${org}`;
    else if (pathname === '/programs' || pathname.startsWith('/programs/')) title = `${t.nav.programs} – ${org}`;
    else if (pathname === '/our-work') title = `${t.nav.programs} – ${org}`;
    else if (pathname === '/campaigns') title = `${t.nav.campaigns} – ${org}`;
    else if (pathname === '/our-impact' || pathname === '/financial-transparency')
      title = `${t.nav.impact} – ${org}`;
    else if (pathname === '/gallery') title = `${t.nav.gallery} – ${org}`;
    else if (pathname === '/volunteer') title = `${t.nav.volunteer} – ${org}`;
    else if (pathname === '/verify-receipt') title = `${t.nav.verifyReceipt} – ${org}`;
    else if (pathname === '/donate') title = `${t.nav.donateNow} – ${org}`;
    else if (pathname === '/donate/pay') title = `${t.qrPay.completeDonationTitle} – ${org}`;
    else if (pathname === '/donate/success') title = `${t.outcomes.thankYouTitle} – ${org}`;
    else if (pathname === '/donate/pending') title = `${t.outcomes.pendingTitle} – ${org}`;
    else if (pathname === '/donate/failed') title = `${t.outcomes.failedTitle} – ${org}`;
    else if (pathname === '/contact') title = `${t.nav.contact} – ${org}`;
    else if (pathname === '/faq') title = `${t.faq.heading} – ${org}`;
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
    if (pathname === '/programs') return <ProgramsListPage />;
    if (pathname.startsWith('/programs/')) {
      const slug = decodeURIComponent(pathname.slice('/programs/'.length));
      return <ProgramDetailPage slug={slug} />;
    }
    if (pathname === '/our-work') return <OurWorkPage />;
    if (pathname === '/campaigns') return <CampaignsListPage />;
    if (pathname.startsWith('/campaigns/')) {
      const slug = decodeURIComponent(pathname.slice('/campaigns/'.length));
      return <CampaignDetailPage slug={slug} />;
    }
    if (pathname === '/our-impact' || pathname === '/financial-transparency') {
      return <FinancialTransparencyPage />;
    }
    if (pathname === '/gallery') return <GalleryPage />;
    if (pathname === '/volunteer') return <VolunteerPage />;
    if (pathname === '/verify-receipt') return <VerifyReceiptPage />;
    if (pathname === '/donate') return <DonatePage />;
    if (pathname === '/donate/pay') return <DonationQrPayPage />;
    if (pathname === '/donate/success') return <DonationSuccessPage />;
    if (pathname === '/donate/pending') return <DonationPendingPage />;
    if (pathname === '/donate/failed') return <DonationFailedPage />;
    if (pathname === '/contact') return <ContactPage />;
    if (pathname === '/faq') return <FaqPage />;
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
        <p className="text-sm text-[#485951]">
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

  const showMobileBottomNav = !pathname.startsWith('/donate');
  const isHome = pathname === '/' || pathname === '';
  const isCampaigns = pathname.startsWith('/campaigns');
  const isPrograms = pathname.startsWith('/programs') || pathname.startsWith('/our-work');

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F8F5] text-[#17241E]">
      <Header />
      <main className="flex-1">
        <div key={pathname} className="animate-page-enter">
          <Suspense fallback={<RouteFallback />}>{renderPage()}</Suspense>
        </div>
      </main>
      <Footer />

      {showMobileBottomNav && (
        <nav
          aria-label="Mobile quick actions"
          className="sm:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/98 backdrop-blur-xs border-t border-[#DCE6DF] px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_18px_rgba(20,92,67,0.08)]"
        >
          <div className="grid grid-cols-4 gap-1 h-[48px] items-center">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className={`flex flex-col items-center justify-center gap-0.5 h-full rounded-lg text-[11px] font-medium transition-colors ${
                isHome ? 'text-[#145C43] font-semibold' : 'text-[#485951]'
              }`}
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              <span className="truncate max-w-full px-0.5">{t.nav.home}</span>
            </a>

            <a
              href="/campaigns"
              onClick={(e) => {
                e.preventDefault();
                navigate('/campaigns');
              }}
              className={`flex flex-col items-center justify-center gap-0.5 h-full rounded-lg text-[11px] font-medium transition-colors ${
                isCampaigns ? 'text-[#145C43] font-semibold' : 'text-[#485951]'
              }`}
            >
              <FolderHeart className="w-4 h-4" aria-hidden="true" />
              <span className="truncate max-w-full px-0.5">{t.nav.campaigns}</span>
            </a>

            <a
              href="/programs"
              onClick={(e) => {
                e.preventDefault();
                navigate('/programs');
              }}
              className={`flex flex-col items-center justify-center gap-0.5 h-full rounded-lg text-[11px] font-medium transition-colors ${
                isPrograms ? 'text-[#145C43] font-semibold' : 'text-[#485951]'
              }`}
            >
              <Layers className="w-4 h-4" aria-hidden="true" />
              <span className="truncate max-w-full px-0.5">{t.nav.programs}</span>
            </a>

            <a
              href="/donate"
              onClick={(e) => {
                e.preventDefault();
                goToDonate(navigate);
              }}
              className="flex items-center justify-center gap-1.5 h-[40px] mx-0.5 rounded-xl bg-[#145C43] hover:bg-[#0F4733] active:scale-[0.98] text-white text-xs font-semibold shadow-xs transition-all"
            >
              <Heart className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
              <span className="truncate">{lang === 'hi' ? 'दान करें' : 'Donate'}</span>
            </a>
          </div>
        </nav>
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
