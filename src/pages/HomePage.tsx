import React, { useState } from 'react';
import {
  ArrowRight,
  Clock,
  Eye,
  FileCheck2,
  Heart,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { CampaignCard } from '../components/CampaignCard';
import { FaqAccordion } from '../components/FaqAccordion';
import { HeroCarousel } from '../components/HeroCarousel';
import { ContactForm } from '../components/InteractiveForms';
import { ResilientImage } from '../components/ResilientImage';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { getLocalizedCampaign } from '../i18n/campaignCopy';
import { formatDateShort, formatInrFromPaise } from '../utils/format';

export const HomePage: React.FC = () => {
  const { navigate } = useRouter();
  const { data } = useSiteData();
  const { lang, t } = useLanguage();
  const [customAmount, setCustomAmount] = useState('');

  if (!data) return null;

  const {
    settings,
    heroSlides,
    campaigns,
    impactMetrics,
    recentDonations,
    testimonials,
    faqs,
  } = data;

  const featuredCampaigns = campaigns.filter((c) => c.is_featured === 1).slice(0, 3);
  const displayCampaigns = featuredCampaigns.length > 0 ? featuredCampaigns : campaigns.slice(0, 3);
  const verifiedImpact = impactMetrics.filter((m) => m.is_verified === 1 && m.value_text.trim() !== '');

  const hasContactInfo = Boolean(
    settings.contact_phone || settings.contact_email || settings.office_address || settings.contact_hours
  );

  const trustIcons = [
    <Lock key="lock" className="w-4 h-4 text-[#063582]" strokeWidth={1.75} />,
    <FileCheck2 key="file" className="w-4 h-4 text-[#063582]" strokeWidth={1.75} />,
    <Eye key="eye" className="w-4 h-4 text-[#063582]" strokeWidth={1.75} />,
    <ShieldCheck key="shield" className="w-4 h-4 text-[#063582]" strokeWidth={1.75} />,
  ];

  const handleCustomDonate = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(customAmount);
    if (Number.isFinite(numeric) && numeric >= 10) {
      navigate(`/donate?amount=${Math.round(numeric)}`);
    } else {
      navigate('/donate');
    }
  };

  return (
    <div>
      {/* 1. HERO SECTION */}
      <HeroCarousel slides={heroSlides} />

      {/* 2. COMPACT TRUST & TRANSPARENCY INTRODUCTION STRIP */}
      <section aria-label={t.trust.heading} className="bg-white border-b border-[#E6DFD3] py-6 sm:py-8">
        <div className="container-site">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6">
            {t.trust.pillars.map((pillar, idx) => (
              <div key={pillar.title} className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#FAF7F2] border border-[#E6DFD3] flex items-center justify-center shrink-0 mt-0.5">
                  {trustIcons[idx]}
                </div>
                <div className="min-w-0">
                  <h2 className="font-sans text-sm font-semibold text-[#1C1917] leading-snug">
                    {pillar.title}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#57534E] leading-relaxed">{pillar.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. ABOUT SANWARIYA FOUNDATION — WHO WE ARE */}
      <section className="section-pad bg-[#FAF7F2] border-b border-[#E6DFD3]">
        <div className="container-site grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-5">
            <div className="aspect-[4/3] w-full rounded-xl overflow-hidden border border-[#E6DFD3] bg-[#EBE6DF]">
              <ResilientImage
                src="/src/assets/images/about_foundation_supplies_1796193276396.jpg"
                alt={t.about.heading}
                fallbackLabel={t.orgName}
              />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <p className="section-kicker">{t.about.kicker}</p>
            <h2 className="heading-section">{t.about.heading}</h2>
            <p className="text-base text-[#57534E] leading-relaxed max-w-2xl">{t.about.p1}</p>
            <p className="text-sm sm:text-base text-[#57534E] leading-relaxed max-w-2xl">
              <strong className="font-semibold text-[#1C1917]">{t.about.missionLabel}: </strong>
              {lang === 'en' &&
              settings.mission_statement &&
              !settings.mission_statement.startsWith('To advance dignified access')
                ? settings.mission_statement
                : t.about.missionSummary}
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => navigate('/about')}
                className="btn-secondary"
              >
                <span>{t.about.readMore}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. OUR CAUSES — HOW WE HELP */}
      <section className="section-pad bg-white border-b border-[#E6DFD3]">
        <div className="container-site">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
            <div className="max-w-xl space-y-1.5">
              <p className="section-kicker">{t.causes.kicker}</p>
              <h2 className="heading-section">{t.causes.heading}</h2>
              <p className="text-sm sm:text-base text-[#57534E]">{t.causes.subheading}</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/our-work')}
              className="btn-secondary self-start sm:self-auto"
            >
              <span>{t.causes.viewCampaigns}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {t.causes.items.map((cause) => (
              <article
                key={cause.slug}
                className="card-surface overflow-hidden flex flex-col group"
              >
                <a
                  href={`/our-work#${cause.anchor}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(`/our-work#${cause.anchor}`);
                  }}
                  className="aspect-[4/3] w-full bg-[#EBE6DF] overflow-hidden shrink-0 block"
                >
                  <ResilientImage
                    src={cause.image}
                    alt={cause.title}
                    fallbackLabel={cause.title}
                    className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </a>
                <div className="p-4 sm:p-5 flex flex-col flex-1">
                  <h3 className="font-display text-base sm:text-lg font-semibold text-[#1C1917] leading-snug mb-1">
                    {cause.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed line-clamp-2 flex-1 mb-3">
                    {cause.desc}
                  </p>
                  <a
                    href={`/our-work#${cause.anchor}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/our-work#${cause.anchor}`);
                    }}
                    className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#063582] hover:underline underline-offset-4 self-start py-1"
                  >
                    <span>{t.causes.exploreArea}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 5. FEATURED DONATION CAMPAIGNS — PEOPLE NEED YOUR SUPPORT */}
      <section className="section-pad bg-[#FAF7F2]">
        <div className="container-site">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
            <div className="max-w-xl space-y-1.5">
              <p className="section-kicker">{t.campaigns.kicker}</p>
              <h2 className="heading-section">{t.campaigns.sectionHeading}</h2>
              <p className="text-sm sm:text-base text-[#57534E]">{t.campaigns.sectionSubtext}</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/campaigns')}
              className="btn-secondary self-start sm:self-auto"
            >
              <span>{t.campaigns.viewAll}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {displayCampaigns.length === 0 ? (
            <div className="card-surface p-8 text-center">
              <p className="text-sm sm:text-base text-[#57534E]">{t.campaigns.noCampaigns}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {displayCampaigns.map((campaign) => (
                <CampaignCard key={campaign.id} campaign={campaign} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6. HOW YOUR DONATION HELPS — BRAND FOCAL CONVERSION BAND */}
      <section className="section-pad bg-[#063582] text-white">
        <div className="container-site space-y-7">
          <div className="max-w-2xl space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#FDE68A]">
              {t.easyDonate.kicker}
            </p>
            <h2 className="font-display text-2xl sm:text-[1.85rem] font-semibold text-white leading-[1.22] headline-balance">
              {t.easyDonate.heading}
            </h2>
            <p className="text-sm sm:text-base text-[#DBEAFE]">{t.easyDonate.subtext}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {t.easyDonate.tiers.map((tier) => (
              <button
                key={tier.amount}
                type="button"
                onClick={() => navigate(`/donate?amount=${tier.amount}`)}
                className="text-left bg-white text-[#1C1917] rounded-xl p-5 flex flex-col justify-between gap-3 border border-white/10 hover:bg-[#FAF7F2] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE68A] cursor-pointer group"
              >
                <div>
                  <span className="font-mono text-2xl font-semibold text-[#063582] tabular-nums block">
                    ₹{tier.amount.toLocaleString('en-IN')}
                  </span>
                  <p className="mt-1.5 text-xs sm:text-sm text-[#57534E] leading-relaxed">
                    {tier.desc}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#063582] group-hover:underline underline-offset-4 pt-1">
                  <span>{t.easyDonate.donateSelected}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>

          <form
            onSubmit={handleCustomDonate}
            className="bg-white/10 border border-white/15 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
          >
            <label htmlFor="home-custom-amt" className="text-sm font-medium text-white">
              {t.easyDonate.customLabel}
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:w-auto w-full">
              <div className="relative sm:w-48">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-[#57534E]">
                  ₹
                </span>
                <input
                  id="home-custom-amt"
                  type="number"
                  inputMode="numeric"
                  min={10}
                  max={10000000}
                  step="1"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  placeholder={t.easyDonate.customPlaceholder}
                  className="w-full pl-8 pr-3 py-2.5 min-h-[44px] rounded-lg bg-white text-[#1C1917] font-mono text-sm placeholder:text-[#78716C] focus:outline-none focus:ring-2 focus:ring-[#FDE68A]"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-[#FDE68A] text-[#1C1917] hover:bg-[#FCD34D] font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>{t.easyDonate.donateSelected}</span>
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* 7. VERIFIED IMPACT & SUPPORTERS (Shown when verified metrics or recent verified donations exist) */}
      {(verifiedImpact.length > 0 || (settings.show_recent_donors_public && recentDonations.length > 0)) && (
        <section className="section-pad bg-[#FAF7F2] border-b border-[#E6DFD3]">
          <div className="container-site space-y-8">
            {verifiedImpact.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {verifiedImpact.map((metric) => (
                  <div key={metric.id} className="bg-white border border-[#E6DFD3] rounded-xl p-4">
                    <p className="font-mono text-2xl font-semibold text-[#063582] tabular-nums">
                      {metric.value_text}
                    </p>
                    <p className="mt-1 text-sm font-medium text-[#1C1917]">{metric.label}</p>
                    {metric.unit_note && (
                      <p className="mt-0.5 text-xs text-[#57534E]">{metric.unit_note}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {settings.show_recent_donors_public && recentDonations.length > 0 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#1C1917]">
                    {t.supporters.heading}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#57534E]">{t.supporters.subtext}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {recentDonations.map((d) => {
                    const matchedCamp = campaigns.find((c) => c.slug === d.campaign_slug);
                    const campLabel = matchedCamp
                      ? getLocalizedCampaign(matchedCamp, lang).title
                      : d.campaign_title || t.donatePage.generalFund;
                    return (
                      <div
                        key={d.id}
                        className="bg-white border border-[#E6DFD3] rounded-xl p-4"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="font-semibold text-sm text-[#1C1917] truncate">
                            {d.display_name}
                          </p>
                          <p className="font-mono text-sm font-semibold text-[#063582] tabular-nums shrink-0">
                            {formatInrFromPaise(d.amount_paise)}
                          </p>
                        </div>
                        <p className="mt-1 text-xs text-[#57534E] line-clamp-1">{campLabel}</p>
                        <p className="mt-0.5 text-xs text-[#78716C]">{formatDateShort(d.verified_at)}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 8. TESTIMONIALS (Shown only if admin-approved testimonials exist) */}
      {settings.show_testimonials_section && testimonials.length > 0 && (
        <section className="section-pad bg-[#F3EEE5] border-b border-[#E6DFD3]">
          <div className="container-site space-y-6">
            <h2 className="heading-section">{t.testimonials.heading}</h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {testimonials.map((item) => (
                <article
                  key={item.id}
                  className="card-surface p-5 flex flex-col justify-between"
                >
                  <blockquote className="text-sm sm:text-base text-[#1C1917] leading-relaxed">
                    “{item.quote}”
                  </blockquote>
                  <div className="mt-4 pt-3 border-t border-[#F3EEE5] text-xs sm:text-sm text-[#57534E]">
                    <span className="font-semibold text-[#1C1917]">{item.author_name}</span>
                    {item.location && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>{item.location}</span>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 10. FAQS & TRANSPARENCY LINKS */}
      <section className="section-pad bg-white border-b border-[#E6DFD3]">
        <div className="container-site grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-4 space-y-4">
            <p className="section-kicker">{t.faq.kicker}</p>
            <h2 className="heading-section">{t.faq.heading}</h2>
            <p className="text-sm text-[#57534E] leading-relaxed">{t.faq.subtitle}</p>
            <div className="pt-1 flex flex-col items-start gap-2 text-sm">
              <a
                href="/financial-transparency"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/financial-transparency');
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-[#063582] hover:underline underline-offset-4"
              >
                <span>{t.faq.transparencyLink}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
              <a
                href="/policies"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/policies');
                }}
                className="inline-flex items-center gap-1.5 font-medium text-[#57534E] hover:text-[#063582] hover:underline underline-offset-4"
              >
                <span>{t.trust.links.allPolicies}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-8">
            <FaqAccordion faqs={faqs} />
          </div>
        </div>
      </section>

      {/* 11. CONTACT SECTION */}
      <section className="section-pad bg-[#FAF7F2]">
        <div className="container-site grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="section-kicker">{t.contact.kicker}</p>
            <h2 className="heading-section">{t.contact.heading}</h2>
            <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
              {t.contact.subtext}
            </p>

            {hasContactInfo && (
              <div className="card-surface p-5 space-y-3.5 text-sm">
                {settings.contact_phone && (
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-[#063582] mt-1 shrink-0" />
                    <div>
                      <span className="text-xs text-[#78716C] block">{t.contact.phoneLabel}</span>
                      <a
                        href={`tel:${settings.contact_phone}`}
                        className="font-medium text-[#1C1917] hover:underline"
                      >
                        {settings.contact_phone}
                      </a>
                    </div>
                  </div>
                )}
                {settings.contact_email && (
                  <div className="flex items-start gap-3">
                    <Mail className="w-4 h-4 text-[#063582] mt-1 shrink-0" />
                    <div>
                      <span className="text-xs text-[#78716C] block">{t.contact.emailLabel}</span>
                      <a
                        href={`mailto:${settings.contact_email}`}
                        className="font-medium text-[#1C1917] hover:underline break-all"
                      >
                        {settings.contact_email}
                      </a>
                    </div>
                  </div>
                )}
                {settings.office_address && (
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#063582] mt-1 shrink-0" />
                    <div>
                      <span className="text-xs text-[#78716C] block">{t.contact.addressLabel}</span>
                      <span className="font-medium text-[#1C1917]">{settings.office_address}</span>
                    </div>
                  </div>
                )}
                {settings.contact_hours && (
                  <div className="flex items-start gap-3">
                    <Clock className="w-4 h-4 text-[#063582] mt-1 shrink-0" />
                    <div>
                      <span className="text-xs text-[#78716C] block">{t.contact.hoursLabel}</span>
                      <span className="font-medium text-[#1C1917]">{settings.contact_hours}</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            <ContactForm />
          </div>
        </div>
      </section>
    </div>
  );
};
