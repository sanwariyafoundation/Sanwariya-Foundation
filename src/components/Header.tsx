import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Globe, Heart, Menu, X } from 'lucide-react';
import { BRAND_IDENTITY } from '../config/branding';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { BrandMark } from './BrandMark';

export const Header: React.FC = () => {
  const { pathname, navigate } = useRouter();
  const { data } = useSiteData();
  const { lang, setLang, t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [workMenuOpen, setWorkMenuOpen] = useState(false);
  const workMenuRef = useRef<HTMLDivElement | null>(null);

  const orgName =
    lang === 'hi' && (!data?.settings.org_name || data.settings.org_name === 'Sanwariya Foundation')
      ? t.orgName
      : data?.settings.org_name || t.orgName;
  const tagline = lang === 'hi' ? BRAND_IDENTITY.taglineHi : BRAND_IDENTITY.tagline;
  const logoUrl = data?.settings.logo_url || '';

  const workSubItems = [
    { label: t.nav.workSublinks.animalWelfare, path: '/our-work#animal-welfare' },
    { label: t.nav.workSublinks.gauSeva, path: '/our-work#gau-seva' },
    { label: t.nav.workSublinks.communityService, path: '/our-work#community-service' },
    { label: t.nav.workSublinks.allWork, path: '/our-work' },
  ];

  const handleLink = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    setMobileOpen(false);
    setWorkMenuOpen(false);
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

  const navLinkClass = (active: boolean) =>
    `text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#063582] ${
      active
        ? 'text-[#063582] border-[#063582] font-semibold'
        : 'text-[#57534E] border-transparent hover:text-[#063582]'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/98 border-b border-[#E6DFD3]">
      <div className="container-site h-16 sm:h-[70px] flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
        {/* LEFT: Official Sanwariya Foundation Emblem + Title */}
        <a
          href="/"
          onClick={(e) => handleLink(e, '/')}
          className="flex items-center gap-2 sm:gap-3 min-w-0 min-h-[44px] rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#063582]"
        >
          <BrandMark logoUrl={logoUrl} orgName={orgName} variant="emblem" size="lg" />
          <div className="min-w-0 leading-tight">
            <span className="block font-display text-[15px] sm:text-[17px] font-bold tracking-tight text-[#063582] truncate">
              {orgName}
            </span>
            <span className="hidden sm:block text-[10.5px] font-medium text-[#C2410C] tracking-wide truncate">
              {tagline}
            </span>
          </div>
        </a>

        {/* CENTRE: Clean Single-Line Navigation with Accessible Our Work Focus Menu */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-6 xl:gap-7">
          <a href="/" onClick={(e) => handleLink(e, '/')} className={navLinkClass(pathname === '/')}>
            {t.nav.home}
          </a>
          <a
            href="/about"
            onClick={(e) => handleLink(e, '/about')}
            className={navLinkClass(pathname.startsWith('/about'))}
          >
            {t.nav.about}
          </a>

          <div
            ref={workMenuRef}
            className="relative"
            onMouseEnter={() => setWorkMenuOpen(true)}
            onMouseLeave={() => setWorkMenuOpen(false)}
          >
            <div className="flex items-center gap-0.5">
              <a
                href="/our-work"
                onClick={(e) => handleLink(e, '/our-work')}
                className={navLinkClass(pathname.startsWith('/our-work'))}
              >
                {t.nav.causes}
              </a>
              <button
                type="button"
                aria-expanded={workMenuOpen}
                aria-haspopup="true"
                aria-label={t.nav.causes}
                onClick={() => setWorkMenuOpen((prev) => !prev)}
                className="p-1 rounded text-[#57534E] hover:text-[#063582] focus-visible:outline-2 focus-visible:outline-[#063582] cursor-pointer"
              >
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${workMenuOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            {workMenuOpen && (
              <div className="absolute left-0 top-full pt-2 w-60 z-50">
                <div className="bg-white border border-[#E6DFD3] rounded-xl shadow-md py-1.5">
                  {workSubItems.map((sub) => (
                    <a
                      key={sub.path}
                      href={sub.path}
                      onClick={(e) => handleLink(e, sub.path)}
                      className="block px-4 py-2 text-sm text-[#1C1917] hover:bg-[#FAF7F2] hover:text-[#063582] transition-colors"
                    >
                      {sub.label}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          <a
            href="/campaigns"
            onClick={(e) => handleLink(e, '/campaigns')}
            className={navLinkClass(pathname.startsWith('/campaigns'))}
          >
            {t.nav.campaigns}
          </a>
          <a
            href="/contact"
            onClick={(e) => handleLink(e, '/contact')}
            className={navLinkClass(pathname.startsWith('/contact'))}
          >
            {t.nav.contact}
          </a>
        </nav>

        {/* RIGHT: Language Selector + Primary Donate Button */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <div
            role="group"
            aria-label="Language selector"
            className="inline-flex items-center rounded-lg border border-[#E6DFD3] bg-[#FAF7F2] p-0.5 shrink-0"
          >
            <Globe className="w-3.5 h-3.5 text-[#57534E] ml-1.5 mr-1 hidden sm:block" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={`px-1.5 sm:px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap min-h-[32px] cursor-pointer ${
                lang === 'en'
                  ? 'bg-[#063582] text-white'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('hi')}
              aria-pressed={lang === 'hi'}
              className={`px-1.5 sm:px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap min-h-[32px] cursor-pointer ${
                lang === 'hi'
                  ? 'bg-[#063582] text-white'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              हिंदी
            </button>
          </div>

          <a
            href="/donate"
            onClick={(e) => handleLink(e, '/donate')}
            className="hidden sm:inline-flex btn-primary !min-h-[40px] !py-2 !px-4"
          >
            <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
            <span>{t.nav.donateNow}</span>
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? t.nav.close : t.nav.menu}
            className="lg:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-[#E6DFD3] bg-white text-[#1C1917] hover:bg-[#F3EEE5] transition-colors focus-visible:outline-2 focus-visible:outline-[#063582]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#E6DFD3] bg-white max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain">
          <nav aria-label="Mobile navigation" className="container-site py-3 flex flex-col gap-1">
            <a
              href="/"
              onClick={(e) => handleLink(e, '/')}
              className={`px-3.5 py-2.5 rounded-lg text-base font-medium transition-colors min-h-[44px] flex items-center ${
                pathname === '/' ? 'bg-[#EFF6FF] text-[#063582] font-semibold' : 'text-[#1C1917] hover:bg-[#FAF7F2]'
              }`}
            >
              {t.nav.home}
            </a>
            <a
              href="/about"
              onClick={(e) => handleLink(e, '/about')}
              className={`px-3.5 py-2.5 rounded-lg text-base font-medium transition-colors min-h-[44px] flex items-center ${
                pathname.startsWith('/about') ? 'bg-[#EFF6FF] text-[#063582] font-semibold' : 'text-[#1C1917] hover:bg-[#FAF7F2]'
              }`}
            >
              {t.nav.about}
            </a>
            <a
              href="/our-work"
              onClick={(e) => handleLink(e, '/our-work')}
              className={`px-3.5 py-2.5 rounded-lg text-base font-medium transition-colors min-h-[44px] flex items-center ${
                pathname.startsWith('/our-work') ? 'bg-[#EFF6FF] text-[#063582] font-semibold' : 'text-[#1C1917] hover:bg-[#FAF7F2]'
              }`}
            >
              {t.nav.causes}
            </a>
            <div className="pl-4 flex flex-col gap-0.5 border-l-2 border-[#E6DFD3] ml-3.5 my-0.5">
              {workSubItems.slice(0, 3).map((sub) => (
                <a
                  key={sub.path}
                  href={sub.path}
                  onClick={(e) => handleLink(e, sub.path)}
                  className="px-3 py-2 rounded-lg text-sm text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#063582] min-h-[40px] flex items-center"
                >
                  {sub.label}
                </a>
              ))}
            </div>
            <a
              href="/campaigns"
              onClick={(e) => handleLink(e, '/campaigns')}
              className={`px-3.5 py-2.5 rounded-lg text-base font-medium transition-colors min-h-[44px] flex items-center ${
                pathname.startsWith('/campaigns') ? 'bg-[#EFF6FF] text-[#063582] font-semibold' : 'text-[#1C1917] hover:bg-[#FAF7F2]'
              }`}
            >
              {t.nav.campaigns}
            </a>
            <a
              href="/contact"
              onClick={(e) => handleLink(e, '/contact')}
              className={`px-3.5 py-2.5 rounded-lg text-base font-medium transition-colors min-h-[44px] flex items-center ${
                pathname.startsWith('/contact') ? 'bg-[#EFF6FF] text-[#063582] font-semibold' : 'text-[#1C1917] hover:bg-[#FAF7F2]'
              }`}
            >
              {t.nav.contact}
            </a>
            <a
              href="/donate"
              onClick={(e) => handleLink(e, '/donate')}
              className="mt-2 w-full btn-primary !min-h-[46px]"
            >
              <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>{t.nav.donateNow}</span>
            </a>
          </nav>
        </div>
      )}
    </header>
  );
};
