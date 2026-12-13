import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Globe,
  Heart,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BRAND_IDENTITY } from '../config/branding';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { BrandMark } from './BrandMark';
import { trackAnalyticsEvent } from '../utils/analyticsClient';
import { setDonatePrefill } from '../utils/donateNav';

export const Header: React.FC = () => {
  const { pathname, navigate } = useRouter();
  const { data } = useSiteData();
  const { lang, setLang, t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [workMenuOpen, setWorkMenuOpen] = useState(false);
  const workMenuRef = useRef<HTMLDivElement | null>(null);

  const settings = data?.settings;
  const orgName =
    lang === 'hi' && (!settings?.org_name || settings.org_name === 'Sanwariya Foundation')
      ? t.orgName
      : settings?.org_name || t.orgName;
  const tagline = lang === 'hi' ? BRAND_IDENTITY.taglineHi : BRAND_IDENTITY.tagline;
  const logoUrl = settings?.logo_url || '';

  const programSubItems = [
    { label: lang === 'hi' ? 'शिक्षा एवं साक्षरता' : 'Education & Literacy', path: '/programs/education' },
    { label: lang === 'hi' ? 'भोजन एवं पोषण सहायता' : 'Food & Nutrition Relief', path: '/programs/food-nutrition' },
    { label: lang === 'hi' ? 'स्वास्थ्य सेवा पहुँच' : 'Healthcare & Medical Camps', path: '/programs/healthcare' },
    { label: lang === 'hi' ? 'महिला सशक्तिकरण' : 'Women Empowerment', path: '/programs/women-empowerment' },
    { label: lang === 'hi' ? 'सामुदायिक विकास' : 'Community Development', path: '/programs/community-development' },
    { label: lang === 'hi' ? 'पशु कल्याण एवं गौ सेवा' : 'Animal Welfare & Gau Seva', path: '/programs/animal-welfare' },
    { label: t.nav.gallery, path: '/gallery' },
    { label: t.nav.volunteer, path: '/volunteer' },
    { label: t.nav.verifyReceipt, path: '/verify-receipt' },
    { label: t.nav.workSublinks.allWork, path: '/programs' },
  ];

  const handleLink = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    setMobileOpen(false);
    setWorkMenuOpen(false);
    if (path === '/donate') {
      setDonatePrefill(undefined);
    }
    navigate(path);
  };

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (workMenuRef.current && !workMenuRef.current.contains(e.target as Node)) {
        setWorkMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setWorkMenuOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  const navLinkClass = (active: boolean) =>
    `text-sm font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#145C43] ${
      active
        ? 'text-[#145C43] border-[#145C43] font-semibold'
        : 'text-[#485951] border-transparent hover:text-[#145C43]'
    }`;

  const mobileNavLinks = [
    { label: t.nav.home, path: '/', active: pathname === '/' },
    { label: t.nav.campaigns, path: '/campaigns', active: pathname.startsWith('/campaigns') },
    {
      label: t.nav.programs,
      path: '/programs',
      active: pathname.startsWith('/programs') || pathname.startsWith('/our-work'),
    },
    {
      label: t.nav.impact,
      path: '/our-impact',
      active: pathname.startsWith('/our-impact') || pathname.startsWith('/financial-transparency'),
    },
    { label: t.nav.about, path: '/about', active: pathname.startsWith('/about') },
    { label: t.nav.gallery, path: '/gallery', active: pathname.startsWith('/gallery') },
    { label: t.nav.volunteer, path: '/volunteer', active: pathname.startsWith('/volunteer') },
    { label: t.nav.verifyReceipt, path: '/verify-receipt', active: pathname.startsWith('/verify-receipt') },
    { label: t.nav.contact, path: '/contact', active: pathname.startsWith('/contact') },
    { label: t.footer.legalPolicies, path: '/policies', active: pathname.startsWith('/policies') },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/96 backdrop-blur-xs border-b border-[#DCE6DF]">
        <div className="container-site h-[50px] sm:h-[68px] flex items-center justify-between gap-2 sm:gap-4">
          {/* LEFT: Official Sanwariya Foundation Emblem + Title */}
          <a
            href="/"
            onClick={(e) => handleLink(e, '/')}
            className="flex items-center gap-2 sm:gap-2.5 min-w-0 min-h-[44px] rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#145C43]"
          >
            <BrandMark logoUrl={logoUrl} orgName={orgName} variant="emblem" size="md" />
            <div className="min-w-0 leading-tight">
              <span className="block font-display text-[15px] sm:text-[17px] font-bold tracking-tight text-[#145C43] truncate">
                {orgName}
              </span>
              <span className="hidden md:block text-[11px] font-medium text-[#7C5A18] tracking-wide truncate">
                {tagline}
              </span>
            </div>
          </a>

          {/* CENTRE: Clean 5-Link Single-Line Desktop Nav */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-6">
            <a
              href="/campaigns"
              onClick={(e) => handleLink(e, '/campaigns')}
              className={navLinkClass(pathname.startsWith('/campaigns'))}
            >
              {t.nav.campaigns}
            </a>

            <div
              ref={workMenuRef}
              className="relative"
              onMouseEnter={() => setWorkMenuOpen(true)}
              onMouseLeave={() => setWorkMenuOpen(false)}
            >
              <div className="flex items-center gap-0.5">
                <a
                  href="/programs"
                  onClick={(e) => handleLink(e, '/programs')}
                  className={navLinkClass(
                    pathname.startsWith('/programs') ||
                      pathname.startsWith('/our-work') ||
                      pathname.startsWith('/gallery') ||
                      pathname.startsWith('/volunteer')
                  )}
                >
                  {t.nav.programs}
                </a>
                <button
                  type="button"
                  aria-expanded={workMenuOpen}
                  aria-haspopup="true"
                  aria-label={t.nav.programs}
                  onClick={() =>
                    setWorkMenuOpen((prev) => {
                      const next = !prev;
                      trackAnalyticsEvent(next ? 'navigation_open' : 'navigation_close', {
                        metadata: { menu_surface: 'desktop_programs_dropdown' },
                      });
                      return next;
                    })
                  }
                  className="p-1 rounded-md text-[#485951] hover:text-[#145C43] focus-visible:outline-2 focus-visible:outline-[#145C43] cursor-pointer"
                >
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      workMenuOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              {workMenuOpen && (
                <div className="absolute left-0 top-full pt-2 w-64 z-50">
                  <div className="bg-white border border-[#DCE6DF] rounded-2xl shadow-lg py-2">
                    {programSubItems.map((sub, idx) => (
                      <a
                        key={sub.path}
                        href={sub.path}
                        onClick={(e) => handleLink(e, sub.path)}
                        className={`block px-4 py-2 text-sm transition-colors ${
                          idx === programSubItems.length - 1
                            ? 'mt-1.5 pt-2.5 border-t border-[#EAF3EC] font-semibold text-[#145C43] hover:bg-[#EAF3EC]'
                            : idx === 6
                              ? 'mt-1 pt-2 border-t border-[#F4F8F5] text-[#17241E] hover:bg-[#F4F8F5] hover:text-[#145C43]'
                              : 'text-[#17241E] hover:bg-[#F4F8F5] hover:text-[#145C43]'
                        }`}
                      >
                        {sub.label}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <a
              href="/our-impact"
              onClick={(e) => handleLink(e, '/our-impact')}
              className={navLinkClass(
                pathname.startsWith('/our-impact') || pathname.startsWith('/financial-transparency')
              )}
            >
              {t.nav.impact}
            </a>

            <a
              href="/about"
              onClick={(e) => handleLink(e, '/about')}
              className={navLinkClass(pathname.startsWith('/about'))}
            >
              {t.nav.about}
            </a>

            <a
              href="/contact"
              onClick={(e) => handleLink(e, '/contact')}
              className={navLinkClass(pathname.startsWith('/contact'))}
            >
              {t.nav.contact}
            </a>
          </nav>

          {/* RIGHT: Language Switch + Primary Donate CTA + Mobile Sheet Trigger */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <div
              role="group"
              aria-label="Language selector"
              className="inline-flex items-center rounded-xl border border-[#DCE6DF] bg-[#F4F8F5] p-0.5 shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-[#485951] ml-1.5 mr-1 hidden xl:block" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`px-2 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap min-h-[32px] cursor-pointer ${
                  lang === 'en' ? 'bg-[#145C43] text-white shadow-xs' : 'text-[#485951] hover:text-[#17241E]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('hi')}
                aria-pressed={lang === 'hi'}
                className={`px-2 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap min-h-[32px] cursor-pointer ${
                  lang === 'hi' ? 'bg-[#145C43] text-white shadow-xs' : 'text-[#485951] hover:text-[#17241E]'
                }`}
              >
                हिंदी
              </button>
            </div>

            <a
              href="/donate"
              onClick={(e) => handleLink(e, '/donate')}
              className="hidden sm:inline-flex btn-primary !min-h-[42px] !py-2 !px-4"
            >
              <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>{t.nav.donateNow}</span>
            </a>

            <button
              type="button"
              onClick={() =>
                setMobileOpen((prev) => {
                  const next = !prev;
                  trackAnalyticsEvent(next ? 'navigation_open' : 'navigation_close', {
                    metadata: { menu_surface: 'mobile_drawer' },
                  });
                  return next;
                })
              }
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? t.nav.close : t.nav.menu}
              className="lg:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl border border-[#DCE6DF] bg-white text-[#145C43] hover:bg-[#EAF3EC] active:scale-[0.97] transition-all focus-visible:outline-2 focus-visible:outline-[#145C43] cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Thumb-Friendly Bottom Sheet Menu */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={t.nav.menu}
        >
          <button
            type="button"
            aria-label={t.nav.close}
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-[#0B2E21]/45 backdrop-blur-xs cursor-pointer"
          />

          <div className="relative bg-white rounded-t-3xl border-t border-[#DCE6DF] shadow-2xl max-h-[86dvh] flex flex-col animate-sheet-up">
            {/* Sheet Drag Handle & Title */}
            <div className="px-4 pt-3 pb-2.5 border-b border-[#EAF3EC] flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <BrandMark logoUrl={logoUrl} orgName={orgName} variant="emblem" size="sm" />
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-[#145C43] truncate">{orgName}</p>
                  <p className="text-[11px] text-[#485951] truncate">{tagline}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label={t.nav.close}
                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl text-[#485951] hover:bg-[#F4F8F5] hover:text-[#145C43] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Navigation Links */}
            <nav aria-label="Mobile navigation" className="overflow-y-auto overscroll-contain px-4 py-3 space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {mobileNavLinks.map((item) => (
                  <a
                    key={item.path}
                    href={item.path}
                    onClick={(e) => handleLink(e, item.path)}
                    className={`px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors min-h-[46px] flex items-center justify-between gap-1 ${
                      item.active
                        ? 'bg-[#145C43] text-white font-semibold'
                        : 'bg-[#F4F8F5] text-[#17241E] hover:bg-[#EAF3EC]'
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    <ChevronRight
                      className={`w-3.5 h-3.5 shrink-0 ${item.active ? 'text-white/80' : 'text-[#485951]'}`}
                      aria-hidden="true"
                    />
                  </a>
                ))}
              </div>

              {/* Direct Program Areas */}
              <div className="pt-2 border-t border-[#EAF3EC]">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#145C43] mb-2">
                  {t.nav.programs}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {programSubItems.slice(0, 6).map((sub) => (
                    <a
                      key={sub.path}
                      href={sub.path}
                      onClick={(e) => handleLink(e, sub.path)}
                      className="px-3 py-2 rounded-xl text-xs font-medium text-[#17241E] bg-white border border-[#DCE6DF] hover:border-[#145C43] hover:bg-[#F4F8F5] min-h-[42px] flex items-center justify-between"
                    >
                      <span className="truncate">{sub.label}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-[#145C43] shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-[#485951] pt-1">
                <a
                  href="/admin"
                  onClick={(e) => handleLink(e, '/admin')}
                  className="inline-flex items-center gap-1.5 py-2 hover:text-[#145C43]"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#145C43]" aria-hidden="true" />
                  <span>{t.footer.adminLink}</span>
                </a>
                <a
                  href="/faq"
                  onClick={(e) => handleLink(e, '/faq')}
                  className="py-2 hover:text-[#145C43] font-medium"
                >
                  FAQs
                </a>
              </div>
            </nav>

            {/* Pinned Primary Donate Action */}
            <div className="px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[#DCE6DF] bg-[#F4F8F5]">
              <a
                href="/donate"
                onClick={(e) => handleLink(e, '/donate')}
                className="w-full btn-primary !min-h-[48px] text-base"
              >
                <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>{t.nav.donateNow}</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
