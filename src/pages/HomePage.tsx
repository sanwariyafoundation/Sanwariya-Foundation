import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  Eye,
  FileCheck2,
  HandHeart,
  Heart,
  Lock,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { CampaignCard } from '../components/CampaignCard';
import { FaqAccordion } from '../components/FaqAccordion';
import { GalleryShowcase } from '../components/GalleryShowcase';
import { HeroCarousel } from '../components/HeroCarousel';
import { ImpactStatsBand } from '../components/ImpactStatsBand';
import { ContactForm } from '../components/InteractiveForms';
import { NewsletterSection } from '../components/NewsletterSection';
import { ResilientImage } from '../components/ResilientImage';
import { RevealSection } from '../components/RevealSection';
import { VolunteerForm } from '../components/VolunteerForm';
import { PROGRAMS_CATALOG } from '../config/programsData';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { getLocalizedCampaign } from '../i18n/campaignCopy';
import { formatDateShort, formatInrFromPaise, isSafeMediaUrl } from '../utils/format';
import { goToDonate } from '../utils/donateNav';

export const HomePage: React.FC = () => {
  const { navigate } = useRouter();
  const { data } = useSiteData();
  const { lang, t } = useLanguage();
  const [customAmount, setCustomAmount] = useState('');
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);

  if (!data) return null;

  const {
    settings,
    heroSlides,
    campaigns,
    impactMetrics,
    donationTiers,
    recentDonations,
    galleryItems,
    impactStories,
    testimonials,
    faqs,
  } = data;

  const showAnnouncement =
    !announcementDismissed && Boolean(settings.announcement_enabled && settings.announcement_text?.trim());

  const featuredCampaigns = campaigns.filter((c) => c.is_featured === 1).slice(0, 3);
  const displayCampaigns = featuredCampaigns.length > 0 ? featuredCampaigns : campaigns.slice(0, 3);

  const verifiedBadges = (settings.trust_badges || []).filter(
    (b) => b.verified && b.label?.trim()
  );

  const hasContactInfo = Boolean(
    settings.contact_phone ||
      settings.contact_email ||
      settings.whatsapp_number ||
      settings.office_address ||
      settings.contact_hours
  );

  const socialEntries = Object.entries(settings.social_links || {}).filter(([, url]) =>
    isSafeMediaUrl(url)
  );

  const trustIcons = [
    <Lock key="lock" className="w-4 h-4 text-[#145C43]" strokeWidth={1.75} />,
    <FileCheck2 key="file" className="w-4 h-4 text-[#145C43]" strokeWidth={1.75} />,
    <Eye key="eye" className="w-4 h-4 text-[#145C43]" strokeWidth={1.75} />,
    <ShieldCheck key="shield" className="w-4 h-4 text-[#145C43]" strokeWidth={1.75} />,
  ];

  const handleCustomDonate = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(customAmount);
    if (Number.isFinite(numeric) && numeric >= 22) {
      goToDonate(navigate, { amountRupees: Math.round(numeric) });
    } else {
      goToDonate(navigate);
    }
  };

  const quickTiers =
    donationTiers.length > 0
      ? donationTiers.slice(0, 4).map((tier) => ({
          amount: Math.round(tier.amount_paise / 100),
          desc: tier.description || tier.label,
        }))
      : t.easyDonate.tiers;

  return (
    <div>
      {/* SECTION 1: OPTIONAL DISMISSIBLE ANNOUNCEMENT (Non-sticky to preserve mobile viewport) */}
      {showAnnouncement && (
        <div className="bg-[#113B2B] text-[#EBF5EE] text-xs sm:text-[13px] border-b border-[#0B2E21]">
          <div className="container-site py-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Megaphone className="w-3.5 h-3.5 text-[#F0C869] shrink-0" aria-hidden="true" />
              <p className="truncate sm:whitespace-normal font-medium leading-snug">
                {settings.announcement_text}
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <a
                href="/donate"
                onClick={(e) => {
                  e.preventDefault();
                  goToDonate(navigate);
                }}
                className="text-[#F0C869] hover:text-white font-semibold underline underline-offset-4 whitespace-nowrap py-1"
              >
                {t.nav.donateNow}
              </a>
              <button
                type="button"
                onClick={() => setAnnouncementDismissed(true)}
                aria-label="Dismiss announcement"
                className="p-1.5 text-[#EBF5EE]/80 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: HERO CAROUSEL */}
      <HeroCarousel slides={heroSlides} />

      {/* SECTION 3: TRUST & ORGANIZATION HIGHLIGHTS */}
      <section
        aria-label={t.trust.heading}
        className="bg-white border-b border-[#DCE6DF] py-6 sm:py-9"
      >
        <div className="container-site space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
            {t.trust.pillars.map((pillar, idx) => (
              <div key={pillar.title} className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#EAF3EC] border border-[#DCE6DF] flex items-center justify-center shrink-0 mt-0.5">
                  {trustIcons[idx]}
                </div>
                <div className="min-w-0">
                  <h2 className="font-sans text-sm font-semibold text-[#17241E] leading-snug">
                    {pillar.title}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#485951] leading-relaxed">{pillar.desc}</p>
                </div>
              </div>
            ))}
          </div>

          {verifiedBadges.length > 0 && (
            <div className="pt-4 border-t border-[#EAF3EC] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#485951]">
              {verifiedBadges.map((badge, i) => (
                <div key={i} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#145C43] shrink-0" aria-hidden="true" />
                  <span className="font-semibold text-[#17241E]">{badge.label}</span>
                  {badge.referenceNote && (
                    <span className="font-mono text-[#485951]">({badge.referenceNote})</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 4: IMPACT STATISTICS */}
      {settings.show_impact_section && (
        <RevealSection>
          <ImpactStatsBand metrics={impactMetrics} />
        </RevealSection>
      )}

      {/* SECTION 5: FEATURED CAMPAIGNS */}
      <RevealSection as="section" className="section-pad bg-[#F4F8F5] border-b border-[#DCE6DF]">
        <div className="container-site">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 sm:mb-7">
            <div className="max-w-xl space-y-1.5">
              <p className="section-kicker">{t.campaigns.kicker}</p>
              <h2 className="heading-section">
                {lang === 'hi' ? t.campaigns.sectionHeading : 'Your Support Can Change Lives.'}
              </h2>
              <p className="text-sm sm:text-base text-[#485951]">{t.campaigns.sectionSubtext}</p>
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
              <p className="text-sm sm:text-base text-[#485951]">{t.campaigns.noCampaigns}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {displayCampaigns.map((campaign) => (
                <CampaignCard key={campaign.id} campaign={campaign} />
              ))}
            </div>
          )}
        </div>
      </RevealSection>

      {/* SECTION 6: ABOUT SANWARIYA FOUNDATION */}
      <RevealSection as="section" className="section-pad bg-white border-b border-[#DCE6DF]">
        <div className="container-site grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-5">
            <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden border border-[#DCE6DF] bg-[#EAF3EC]">
              <ResilientImage
                src="/src/assets/images/about_foundation_supplies_1796193276396.jpg"
                alt={t.about.heading}
                fallbackLabel={t.orgName}
              />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <p className="section-kicker">{t.about.kicker}</p>
            <h2 className="heading-section">
              {lang === 'hi' ? t.about.heading : 'Driven by Humanity. Inspired by Hope.'}
            </h2>
            <p className="text-sm sm:text-base text-[#485951] leading-relaxed max-w-2xl">{t.about.p1}</p>
            <p className="text-sm sm:text-base text-[#485951] leading-relaxed max-w-2xl">{t.about.p2}</p>
            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/about')}
                className="btn-secondary"
              >
                <span>{t.about.readMore}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/verify-receipt')}
                className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-[#145C43] hover:underline underline-offset-4 px-2 py-2 cursor-pointer"
              >
                <span>{t.nav.verifyReceipt}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </RevealSection>

      {/* SECTION 7: MISSION, VISION & 7 CORE VALUES */}
      <RevealSection as="section" className="section-pad bg-[#EAF3EC] border-b border-[#DCE6DF]">
        <div className="container-site space-y-7 sm:space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            <div className="card-surface p-5 sm:p-6 space-y-2.5">
              <div className="inline-flex items-center gap-2 text-[#145C43] font-semibold text-xs uppercase tracking-wider">
                <Target className="w-4 h-4" aria-hidden="true" />
                <span>{t.about.missionLabel}</span>
              </div>
              <p className="text-sm sm:text-base text-[#17241E] leading-relaxed">
                {lang === 'en' && settings.mission_statement
                  ? settings.mission_statement
                  : t.about.missionSummary}
              </p>
            </div>

            <div className="card-surface p-5 sm:p-6 space-y-2.5">
              <div className="inline-flex items-center gap-2 text-[#145C43] font-semibold text-xs uppercase tracking-wider">
                <Compass className="w-4 h-4" aria-hidden="true" />
                <span>{t.about.visionLabel}</span>
              </div>
              <p className="text-sm sm:text-base text-[#17241E] leading-relaxed">
                {lang === 'en' && settings.vision_statement
                  ? settings.vision_statement
                  : 'A compassionate, self-reliant society where families and voiceless animals receive dignified care, nourishment, and opportunity.'}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#17241E]">
              {t.sections.valuesHeading}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {t.sections.coreValues.map((val, idx) => (
                <div key={val.title} className="bg-white border border-[#DCE6DF] rounded-2xl p-4 space-y-1">
                  <span className="font-mono text-xs font-semibold text-[#7C5A18]">
                    0{idx + 1}
                  </span>
                  <h3 className="font-display text-base font-semibold text-[#17241E]">{val.title}</h3>
                  <p className="text-xs sm:text-sm text-[#485951] leading-relaxed">{val.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </RevealSection>

      {/* SECTION 8: OUR PROGRAMS */}
      <RevealSection as="section" className="section-pad bg-white border-b border-[#DCE6DF]">
        <div className="container-site">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 sm:mb-7">
            <div className="max-w-xl space-y-1.5">
              <p className="section-kicker">{t.sections.programsKicker}</p>
              <h2 className="heading-section">{t.sections.programsHeading}</h2>
              <p className="text-sm sm:text-base text-[#485951]">{t.sections.programsSubtext}</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/programs')}
              className="btn-secondary self-start sm:self-auto"
            >
              <span>{t.nav.workSublinks.allWork}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {PROGRAMS_CATALOG.map((prog) => {
              const title = lang === 'hi' ? prog.titleHi : prog.title;
              const desc = lang === 'hi' ? prog.shortDescHi : prog.shortDesc;
              return (
                <article key={prog.slug} className="card-interactive overflow-hidden flex flex-col group">
                  <a
                    href={`/programs/${prog.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/programs/${prog.slug}`);
                    }}
                    className="aspect-[16/10] w-full bg-[#EAF3EC] overflow-hidden shrink-0 block"
                  >
                    <ResilientImage
                      src={prog.image}
                      alt={title}
                      fallbackLabel={title}
                      className="w-full h-full object-cover object-center transition-transform duration-300 lg:group-hover:scale-[1.02]"
                    />
                  </a>
                  <div className="p-4 sm:p-5 flex flex-col flex-1">
                    <h3 className="font-display text-lg font-semibold text-[#17241E] leading-snug mb-1.5">
                      {title}
                    </h3>
                    <p className="text-sm text-[#485951] leading-relaxed line-clamp-2 flex-1 mb-3">
                      {desc}
                    </p>
                    <a
                      href={`/programs/${prog.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/programs/${prog.slug}`);
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[40px] text-sm font-semibold text-[#145C43] hover:underline underline-offset-4 self-start py-1"
                    >
                      <span>{t.causes.exploreArea}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </RevealSection>

      {/* SECTION 9: WHY SUPPORT + QUICK DONATION BAND */}
      <RevealSection as="section" className="section-pad bg-[#F4F8F5] border-b border-[#DCE6DF]">
        <div className="container-site space-y-7 sm:space-y-8">
          <div className="max-w-2xl space-y-1.5">
            <p className="section-kicker">{t.sections.whySupportKicker}</p>
            <h2 className="heading-section">{t.sections.whySupportHeading}</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(settings.why_support || []).slice(0, 6).map((reason) => (
              <div key={reason.title} className="card-surface p-5 space-y-1.5">
                <div className="flex items-center gap-2 text-[#145C43]">
                  <HandHeart className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <h3 className="font-sans text-sm sm:text-base font-semibold text-[#17241E]">
                    {reason.title}
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-[#485951] leading-relaxed">{reason.description}</p>
              </div>
            ))}
          </div>

          {/* Quick Donation Tier Band */}
          <div className="rounded-2xl bg-[#145C43] text-white p-5 sm:p-8 space-y-5 sm:space-y-6 shadow-sm">
            <div className="max-w-2xl space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#F0C869]">
                {t.easyDonate.kicker}
              </p>
              <h3 className="font-display text-xl sm:text-2xl font-semibold text-white">
                {t.easyDonate.heading}
              </h3>
              <p className="text-sm text-[#EBF5EE]/90">{t.easyDonate.subtext}</p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5">
              {quickTiers.map((tier) => (
                <button
                  key={tier.amount}
                  type="button"
                  onClick={() => goToDonate(navigate, { amountRupees: tier.amount })}
                  className="text-left bg-white text-[#17241E] rounded-2xl p-4 sm:p-4.5 flex flex-col justify-between gap-2.5 border border-white/15 hover:bg-[#EAF3EC] active:scale-[0.98] transition-all cursor-pointer group"
                >
                  <div>
                    <span className="font-mono text-xl sm:text-2xl font-semibold text-[#145C43] tabular-nums block">
                      ₹{tier.amount.toLocaleString('en-IN')}
                    </span>
                    <p className="mt-1 text-xs sm:text-sm text-[#485951] leading-relaxed line-clamp-2">
                      {tier.desc}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#145C43] group-hover:underline underline-offset-4">
                    <span>{t.easyDonate.donateSelected}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </button>
              ))}
            </div>

            <form
              onSubmit={handleCustomDonate}
              className="bg-white/12 border border-white/18 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
            >
              <label htmlFor="home-custom-amt" className="text-sm font-medium text-white">
                {t.easyDonate.customLabel}
              </label>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative sm:w-48">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-[#485951]">
                    ₹
                  </span>
                  <input
                    id="home-custom-amt"
                    type="number"
                    inputMode="numeric"
                    min={22}
                    max={10000000}
                    step="1"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    placeholder={t.easyDonate.customPlaceholder}
                    className="w-full pl-8 pr-3 py-2.5 min-h-[48px] rounded-xl bg-white text-[#17241E] font-mono text-base sm:text-sm placeholder:text-[#5B6D64] focus:outline-none focus:ring-2 focus:ring-[#F0C869]"
                  />
                </div>
                <button type="submit" className="btn-gold !min-h-[48px] !px-5">
                  <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>{t.easyDonate.donateSelected}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </RevealSection>

      {/* SECTION 10: DONATION PROCESS (3 TRANSPARENT STEPS) */}
      <RevealSection as="section" className="section-pad bg-white border-b border-[#DCE6DF]">
        <div className="container-site space-y-6 sm:space-y-7">
          <div className="max-w-xl space-y-1.5">
            <p className="section-kicker">{t.sections.processKicker}</p>
            <h2 className="heading-section">{t.sections.processHeading}</h2>
            <p className="text-sm sm:text-base text-[#485951]">{t.sections.processSubtext}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {t.sections.processSteps.map((step, idx) => (
              <div key={step.title} className="card-surface p-5 sm:p-6 space-y-2.5">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#EAF3EC] text-[#145C43] font-mono text-sm font-bold">
                  0{idx + 1}
                </span>
                <h3 className="font-display text-lg font-semibold text-[#17241E]">{step.title}</h3>
                <p className="text-sm text-[#485951] leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </RevealSection>

      {/* SECTION 11: OUR IMPACT SHOWCASE & RECENT SUPPORTERS */}
      <RevealSection as="section" className="section-pad bg-[#F4F8F5] border-b border-[#DCE6DF]">
        <div className="container-site space-y-7 sm:space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-xl space-y-1.5">
              <p className="section-kicker">{t.nav.impact}</p>
              <h2 className="heading-section">
                {lang === 'hi' ? 'पारदर्शिता और ज़मीनी प्रभाव' : 'Transparency & Community Outcomes'}
              </h2>
              <p className="text-sm sm:text-base text-[#485951]">
                {lang === 'hi'
                  ? 'सक्रिय अभियानों की लाइव प्रगति, रसीद सत्यापन और प्रभाव रिपोर्ट देखें।'
                  : 'Review live verified fundraising milestones, consented field updates, and verify any receipt.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button type="button" onClick={() => navigate('/our-impact')} className="btn-secondary">
                <span>{t.nav.impact}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => navigate('/verify-receipt')} className="btn-primary">
                <FileCheck2 className="w-4 h-4" aria-hidden="true" />
                <span>{t.nav.verifyReceipt}</span>
              </button>
            </div>
          </div>

          {impactStories.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {impactStories.slice(0, 3).map((story) => (
                <article key={story.id} className="card-interactive overflow-hidden flex flex-col">
                  {story.image_url && (
                    <div className="aspect-[16/10] bg-[#EAF3EC]">
                      <ResilientImage src={story.image_url} alt={story.title} fallbackLabel={story.title} />
                    </div>
                  )}
                  <div className="p-5 space-y-2">
                    <p className="text-xs font-semibold text-[#145C43]">
                      {story.program_name}
                      {story.location ? ` · ${story.location}` : ''}
                    </p>
                    <h3 className="font-display text-lg font-semibold text-[#17241E]">{story.title}</h3>
                    <p className="text-sm text-[#485951] leading-relaxed">{story.summary}</p>
                  </div>
                </article>
              ))}
            </div>
          )}

          {settings.show_recent_donors_public && recentDonations.length > 0 && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#17241E]">
                  {t.supporters.heading}
                </h3>
                <p className="text-xs sm:text-sm text-[#485951]">{t.supporters.subtext}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                {recentDonations.map((d) => {
                  const matchedCamp = campaigns.find((c) => c.slug === d.campaign_slug);
                  const campLabel = matchedCamp
                    ? getLocalizedCampaign(matchedCamp, lang).title
                    : d.campaign_title || t.donatePage.generalFund;
                  return (
                    <div key={d.id} className="card-surface p-4">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="font-semibold text-sm text-[#17241E] truncate">{d.display_name}</p>
                        <p className="font-mono text-sm font-semibold text-[#145C43] tabular-nums shrink-0">
                          {formatInrFromPaise(d.amount_paise)}
                        </p>
                      </div>
                      <p className="mt-1 text-xs text-[#485951] line-clamp-1">{campLabel}</p>
                      <p className="mt-0.5 text-xs text-[#5B6D64]">{formatDateShort(d.verified_at)}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </RevealSection>

      {/* SECTION 12: PHOTO & VIDEO GALLERY */}
      <RevealSection as="section" className="section-pad bg-white border-b border-[#DCE6DF]">
        <div className="container-site space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-xl space-y-1.5">
              <p className="section-kicker">{t.sections.galleryKicker}</p>
              <h2 className="heading-section">{t.sections.galleryHeading}</h2>
              <p className="text-sm sm:text-base text-[#485951]">{t.sections.gallerySubtext}</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/gallery')}
              className="btn-secondary self-start sm:self-auto"
            >
              <span>{t.sections.openGallery}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <GalleryShowcase items={galleryItems} previewLimit={6} />
        </div>
      </RevealSection>

      {/* SECTION 13: VOLUNTEER SECTION */}
      <RevealSection as="section" className="section-pad bg-[#EAF3EC] border-b border-[#DCE6DF]">
        <div className="container-site grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="section-kicker">{t.sections.volunteerKicker}</p>
            <h2 className="heading-section">{t.sections.volunteerHeading}</h2>
            <p className="text-sm sm:text-base text-[#485951] leading-relaxed">
              {t.sections.volunteerSubtext}
            </p>
            <div className="card-surface p-5 space-y-2.5 text-sm text-[#485951]">
              <p className="font-semibold text-[#17241E] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#145C43]" aria-hidden="true" />
                <span>{lang === 'hi' ? 'स्वयंसेवा के मुख्य अवसर' : 'How Volunteers Contribute'}</span>
              </p>
              <ul className="space-y-1.5 text-xs sm:text-sm list-disc pl-4">
                {lang === 'hi' ? (
                  <>
                    <li>आस-पास के आवारा श्वानों को भोजन और स्वच्छ पेयजल सेवा अभियान</li>
                    <li>राशन किट पैकिंग और जरूरतमंद परिवारों तक सम्मानपूर्वक वितरण</li>
                    <li>छात्र शिक्षण सहायता, साक्षरता शिविर और कार्यक्रम समन्वय</li>
                  </>
                ) : (
                  <>
                    <li>Neighbourhood stray dog feeding & clean water drives</li>
                    <li>Food ration kit packaging and family distribution outreach</li>
                    <li>Student learning support, literacy camps, and event coordination</li>
                  </>
                )}
              </ul>
            </div>
            <button
              type="button"
              onClick={() => navigate('/volunteer')}
              className="btn-secondary"
            >
              <span>{lang === 'hi' ? 'स्वयंसेवक पृष्ठ खोलें' : 'Open Full Volunteer Page'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="lg:col-span-7">
            <VolunteerForm compact />
          </div>
        </div>
      </RevealSection>

      {/* SECTION 14: DONOR TESTIMONIALS */}
      {settings.show_testimonials_section && testimonials.length > 0 && (
        <RevealSection as="section" className="section-pad bg-[#F4F8F5] border-b border-[#DCE6DF]">
          <div className="container-site space-y-6">
            <h2 className="heading-section">{t.testimonials.heading}</h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {testimonials.map((item) => (
                <article key={item.id} className="card-surface p-5 flex flex-col justify-between">
                  <blockquote className="text-sm sm:text-base text-[#17241E] leading-relaxed">
                    “{item.quote}”
                  </blockquote>
                  <div className="mt-4 pt-3 border-t border-[#EAF3EC] text-xs sm:text-sm text-[#485951]">
                    <span className="font-semibold text-[#17241E]">{item.author_name}</span>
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
        </RevealSection>
      )}

      {/* SECTION 15: FAQ ACCORDION */}
      <RevealSection as="section" className="section-pad bg-white border-b border-[#DCE6DF]">
        <div className="container-site grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-12 items-start">
          <div className="lg:col-span-4 space-y-4">
            <p className="section-kicker">{t.faq.kicker}</p>
            <h2 className="heading-section">{t.faq.heading}</h2>
            <p className="text-sm text-[#485951] leading-relaxed">{t.faq.subtitle}</p>
            <div className="pt-1 flex flex-col items-start gap-1 text-sm">
              <a
                href="/financial-transparency"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/financial-transparency');
                }}
                className="inline-flex items-center gap-1.5 min-h-[40px] font-semibold text-[#145C43] hover:underline underline-offset-4"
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
                className="inline-flex items-center gap-1.5 min-h-[40px] font-medium text-[#485951] hover:text-[#145C43] hover:underline underline-offset-4"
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
      </RevealSection>

      {/* SECTION 16: CONTACT SECTION */}
      <RevealSection as="section" className="section-pad bg-[#F4F8F5]">
        <div className="container-site grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="section-kicker">{t.contact.kicker}</p>
            <h2 className="heading-section">{t.contact.heading}</h2>
            <p className="text-sm sm:text-base text-[#485951] leading-relaxed">
              {t.contact.subtext}
            </p>

            {hasContactInfo && (
              <div className="card-surface p-5 space-y-3.5 text-sm">
                {settings.contact_phone && (
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-[#145C43] mt-1 shrink-0" />
                    <div>
                      <span className="text-xs text-[#5B6D64] block">{t.contact.phoneLabel}</span>
                      <a
                        href={`tel:${settings.contact_phone}`}
                        className="font-medium text-[#17241E] hover:underline"
                      >
                        {settings.contact_phone}
                      </a>
                    </div>
                  </div>
                )}
                {settings.whatsapp_number && (
                  <div className="flex items-start gap-3">
                    <MessageCircle className="w-4 h-4 text-[#145C43] mt-1 shrink-0" />
                    <div>
                      <span className="text-xs text-[#5B6D64] block">WhatsApp</span>
                      <a
                        href={`https://wa.me/${settings.whatsapp_number.replace(/[^\d]/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-[#145C43] hover:underline"
                      >
                        {settings.whatsapp_number}
                      </a>
                    </div>
                  </div>
                )}
                {settings.contact_email && (
                  <div className="flex items-start gap-3">
                    <Mail className="w-4 h-4 text-[#145C43] mt-1 shrink-0" />
                    <div>
                      <span className="text-xs text-[#5B6D64] block">{t.contact.emailLabel}</span>
                      <a
                        href={`mailto:${settings.contact_email}`}
                        className="font-medium text-[#17241E] hover:underline break-all"
                      >
                        {settings.contact_email}
                      </a>
                    </div>
                  </div>
                )}
                {settings.office_address && (
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#145C43] mt-1 shrink-0" />
                    <div>
                      <span className="text-xs text-[#5B6D64] block">{t.contact.addressLabel}</span>
                      <span className="font-medium text-[#17241E]">{settings.office_address}</span>
                    </div>
                  </div>
                )}
                {settings.contact_hours && (
                  <div className="flex items-start gap-3">
                    <Clock className="w-4 h-4 text-[#145C43] mt-1 shrink-0" />
                    <div>
                      <span className="text-xs text-[#5B6D64] block">{t.contact.hoursLabel}</span>
                      <span className="font-medium text-[#17241E]">{settings.contact_hours}</span>
                    </div>
                  </div>
                )}
                {socialEntries.length > 0 && (
                  <div className="pt-2 border-t border-[#EAF3EC] flex flex-wrap gap-3">
                    {socialEntries.map(([network, url]) => (
                      <a
                        key={network}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold capitalize text-[#145C43] hover:underline py-1"
                      >
                        {network}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}

            {settings.google_maps_embed_url && isSafeMediaUrl(settings.google_maps_embed_url) && (
              <div className="rounded-2xl overflow-hidden border border-[#DCE6DF] bg-white aspect-[16/9]">
                <iframe
                  title="Sanwariya Foundation Office Location"
                  src={settings.google_maps_embed_url}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="w-full h-full border-0"
                />
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            <ContactForm />
          </div>
        </div>
      </RevealSection>

      {/* SECTION 17: NEWSLETTER SECTION */}
      <NewsletterSection />
    </div>
  );
};
