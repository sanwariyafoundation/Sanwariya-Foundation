import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Download,
  FileCheck2,
  Heart,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { FaqAccordion } from '../components/FaqAccordion';
import { ImpactStatsBand } from '../components/ImpactStatsBand';
import { ContactForm } from '../components/InteractiveForms';
import { ResilientImage } from '../components/ResilientImage';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { getLocalizedCampaign } from '../i18n/campaignCopy';
import { formatInrFromPaise, isSafeMediaUrl } from '../utils/format';
import { goToDonate } from '../utils/donateNav';

export const AboutPage: React.FC = () => {
  const { navigate } = useRouter();
  const { data } = useSiteData();
  const { lang, t } = useLanguage();
  if (!data) return null;
  const { settings } = data;
  const missionCopy =
    lang === 'en' && settings.mission_statement ? settings.mission_statement : t.about.missionSummary;

  return (
    <div className="bg-[#F4F8F5]">
      <section className="bg-white border-b border-[#DCE6DF] py-7 sm:py-10">
        <div className="container-site">
          <div className="max-w-3xl space-y-2">
            <p className="section-kicker">{t.about.kicker}</p>
            <h1 className="heading-page">{t.about.pageTitle}</h1>
            <p className="text-sm sm:text-base text-[#485951] leading-relaxed">{t.about.p1}</p>
          </div>
        </div>
      </section>

      <section className="py-7 sm:py-12">
        <div className="container-site space-y-8 sm:space-y-10">
          <div className="aspect-[16/9] max-h-[440px] w-full rounded-2xl overflow-hidden border border-[#DCE6DF] bg-[#EAF3EC]">
            <ResilientImage
              src="/src/assets/images/about_foundation_supplies_1796193276396.jpg"
              alt={t.orgName}
              fallbackLabel={t.orgName}
              loading="eager"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-8 items-start">
            <div className="lg:col-span-7 space-y-5 text-sm sm:text-base text-[#485951] leading-relaxed">
              <div className="space-y-3">
                <h2 className="heading-section">
                  {lang === 'hi' ? t.about.heading : 'Driven by Humanity. Inspired by Hope.'}
                </h2>
                <p>{t.about.p2}</p>
                {settings.about_extended && <p>{settings.about_extended}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="card-surface p-5 space-y-1.5">
                  <h3 className="font-display text-lg font-semibold text-[#145C43]">
                    {t.about.missionLabel}
                  </h3>
                  <p className="text-sm text-[#485951] leading-relaxed">{missionCopy}</p>
                </div>
                <div className="card-surface p-5 space-y-1.5">
                  <h3 className="font-display text-lg font-semibold text-[#145C43]">
                    {t.about.visionLabel}
                  </h3>
                  <p className="text-sm text-[#485951] leading-relaxed">
                    {lang === 'en' && settings.vision_statement
                      ? settings.vision_statement
                      : t.about.p1}
                  </p>
                </div>
              </div>
            </div>

            <aside className="lg:col-span-5 card-surface p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-lg font-semibold text-[#17241E]">
                  {t.about.governanceTitle}
                </h3>
                <BrandMark logoUrl={settings.logo_url} orgName={t.orgName} variant="full" size="sm" />
              </div>
              <dl className="space-y-3 text-sm border-t border-[#EAF3EC] pt-3">
                <div>
                  <dt className="text-xs text-[#5B6D64]">{t.about.orgLabel}</dt>
                  <dd className="font-medium text-[#17241E]">{t.orgName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5B6D64]">{t.about.regLabel}</dt>
                  <dd className="text-[#485951]">
                    {settings.legal_registration_summary || t.about.regFallback}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5B6D64]">{t.about.taxLabel}</dt>
                  <dd className="text-[#485951]">
                    {settings.tax_exemption_verified ? t.about.taxVerified : t.about.taxUnverified}
                  </dd>
                </div>
              </dl>
              <a
                href="/donate"
                onClick={(e) => {
                  e.preventDefault();
                  goToDonate(navigate);
                }}
                className="btn-primary w-full"
              >
                <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>{t.about.supportBtn}</span>
              </a>
              <button
                type="button"
                onClick={() => navigate('/our-impact')}
                className="btn-secondary w-full"
              >
                <span>{t.nav.impact}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </aside>
          </div>

          <div className="space-y-4">
            <h2 className="heading-section">{t.sections.valuesHeading}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {t.sections.coreValues.map((val, idx) => (
                <div key={val.title} className="card-surface p-4 space-y-1">
                  <span className="font-mono text-xs font-semibold text-[#7C5A18]">0{idx + 1}</span>
                  <h3 className="font-display text-base font-semibold text-[#17241E]">{val.title}</h3>
                  <p className="text-xs sm:text-sm text-[#485951] leading-relaxed">{val.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export const MissionVisionPage: React.FC = () => {
  const { data } = useSiteData();
  const { lang, t } = useLanguage();
  if (!data) return null;
  const { settings } = data;
  const missionCopy =
    lang === 'en' && settings.mission_statement ? settings.mission_statement : t.about.missionSummary;

  return (
    <div className="bg-[#F4F8F5] min-h-[70vh]">
      <section className="bg-white border-b border-[#DCE6DF] py-7 sm:py-10">
        <div className="container-site space-y-1.5">
          <p className="section-kicker">{t.about.kicker}</p>
          <h1 className="heading-page">{t.about.heading}</h1>
        </div>
      </section>

      <section className="py-7 sm:py-12">
        <div className="container-site space-y-7 sm:space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            <div className="card-surface p-5 sm:p-6 space-y-2">
              <h2 className="font-display text-xl font-semibold text-[#145C43]">
                {t.about.missionLabel}
              </h2>
              <p className="text-sm sm:text-base text-[#485951] leading-relaxed">{missionCopy}</p>
            </div>
            <div className="card-surface p-5 sm:p-6 space-y-2">
              <h2 className="font-display text-xl font-semibold text-[#145C43]">
                {t.about.visionLabel}
              </h2>
              <p className="text-sm sm:text-base text-[#485951] leading-relaxed">
                {lang === 'en' && settings.vision_statement ? settings.vision_statement : t.about.p1}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {t.sections.coreValues.map((val, idx) => (
              <div key={val.title} className="card-surface p-4 space-y-1">
                <span className="font-mono text-xs font-semibold text-[#7C5A18]">0{idx + 1}</span>
                <h3 className="font-display text-base font-semibold text-[#17241E]">{val.title}</h3>
                <p className="text-xs sm:text-sm text-[#485951] leading-relaxed">{val.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export const OurWorkPage: React.FC = () => {
  const { navigate } = useRouter();
  const { t } = useLanguage();

  return (
    <div className="bg-[#F4F8F5] min-h-[75vh]">
      <section className="bg-white border-b border-[#DCE6DF] py-7 sm:py-10">
        <div className="container-site flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="section-kicker">{t.causes.kicker}</p>
            <h1 className="heading-page">{t.causes.heading}</h1>
            <p className="text-sm sm:text-base text-[#485951]">{t.causes.subheading}</p>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:overflow-visible sm:flex-wrap">
            {t.causes.focusAreas.map((area) => (
              <a
                key={area.id}
                href={`/our-work#${area.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/our-work#${area.id}`);
                }}
                className="btn-secondary !min-h-[40px] !py-1.5 !px-3.5 !text-xs sm:!text-sm whitespace-nowrap shrink-0"
              >
                {area.kicker}
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="py-7 sm:py-12 border-b border-[#DCE6DF]">
        <div className="container-site space-y-6">
          {t.causes.focusAreas.map((area, index) => (
            <article
              key={area.id}
              id={area.id}
              className="scroll-mt-24 card-surface overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-center"
            >
              <div
                className={`lg:col-span-5 aspect-[16/10] w-full h-full bg-[#EAF3EC] overflow-hidden ${
                  index % 2 === 1 ? 'lg:order-2' : ''
                }`}
              >
                <ResilientImage
                  src={area.image}
                  alt={area.title}
                  fallbackLabel={area.title}
                  loading={index === 0 ? 'eager' : 'lazy'}
                />
              </div>
              <div className={`lg:col-span-7 p-5 sm:p-8 space-y-4 ${index % 2 === 1 ? 'lg:order-1' : ''}`}>
                <p className="section-kicker">{area.kicker}</p>
                <h2 className="heading-section">{area.title}</h2>
                <p className="text-sm sm:text-base text-[#485951] leading-relaxed">{area.summary}</p>
                <ul className="space-y-2 text-sm text-[#17241E]">
                  {area.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#145C43] mt-2 shrink-0" />
                      <span className="text-[#485951]">{point}</span>
                    </li>
                  ))}
                </ul>
                <div className="pt-2 flex flex-wrap gap-3">
                  <a
                    href="/donate"
                    onClick={(e) => {
                      e.preventDefault();
                      goToDonate(navigate);
                    }}
                    className="btn-primary"
                  >
                    <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>{t.nav.donateNow}</span>
                  </a>
                  <button type="button" onClick={() => navigate('/campaigns')} className="btn-secondary">
                    <span>{t.causes.viewCampaigns}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};

export const ContactPage: React.FC = () => {
  const { data } = useSiteData();
  const { t } = useLanguage();
  const settings = data?.settings;

  const hasContactInfo = Boolean(
    settings?.contact_phone ||
      settings?.contact_email ||
      settings?.whatsapp_number ||
      settings?.office_address ||
      settings?.contact_hours
  );

  return (
    <div className="bg-[#F4F8F5] min-h-[75vh]">
      <section className="bg-white border-b border-[#DCE6DF] py-7 sm:py-10">
        <div className="container-site">
          <div className="space-y-1.5 max-w-2xl">
            <p className="section-kicker">{t.contact.kicker}</p>
            <h1 className="heading-page">{t.contact.heading}</h1>
            <p className="text-sm sm:text-base text-[#485951]">{t.contact.subtext}</p>
          </div>
        </div>
      </section>

      <section className="py-7 sm:py-12">
        <div className="container-site grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-8 items-start">
          <div className="lg:col-span-5 space-y-4">
            {hasContactInfo && (
              <div className="card-surface p-5 sm:p-6 space-y-4 text-sm">
                {settings?.contact_phone && (
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-[#145C43] mt-1 shrink-0" />
                    <div>
                      <span className="text-xs text-[#5B6D64] block">{t.contact.phoneLabel}</span>
                      <a href={`tel:${settings.contact_phone}`} className="font-medium text-[#17241E] hover:underline">
                        {settings.contact_phone}
                      </a>
                    </div>
                  </div>
                )}
                {settings?.whatsapp_number && (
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
                {settings?.contact_email && (
                  <div className="flex items-start gap-3">
                    <Mail className="w-4 h-4 text-[#145C43] mt-1 shrink-0" />
                    <div>
                      <span className="text-xs text-[#5B6D64] block">{t.contact.emailLabel}</span>
                      <a href={`mailto:${settings.contact_email}`} className="font-medium text-[#17241E] hover:underline break-all">
                        {settings.contact_email}
                      </a>
                    </div>
                  </div>
                )}
                {settings?.office_address && (
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#145C43] mt-1 shrink-0" />
                    <div>
                      <span className="text-xs text-[#5B6D64] block">{t.contact.addressLabel}</span>
                      <span className="font-medium text-[#17241E]">{settings.office_address}</span>
                    </div>
                  </div>
                )}
                {settings?.contact_hours && (
                  <div className="flex items-start gap-3">
                    <Clock className="w-4 h-4 text-[#145C43] mt-1 shrink-0" />
                    <div>
                      <span className="text-xs text-[#5B6D64] block">{t.contact.hoursLabel}</span>
                      <span className="font-medium text-[#17241E]">{settings.contact_hours}</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {settings?.google_maps_embed_url && isSafeMediaUrl(settings.google_maps_embed_url) && (
              <div className="rounded-2xl overflow-hidden border border-[#DCE6DF] bg-white aspect-[16/9]">
                <iframe
                  title="Sanwariya Foundation Office Map"
                  src={settings.google_maps_embed_url}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="w-full h-full border-0"
                />
              </div>
            )}

            <div className="card-surface p-5 space-y-2 text-sm text-[#485951]">
              <p className="font-semibold text-[#17241E]">{t.trust.pillars[3].title}</p>
              <p>{t.trust.pillars[3].desc}</p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <ContactForm />
          </div>
        </div>
      </section>
    </div>
  );
};

export const FaqPage: React.FC = () => {
  const { data } = useSiteData();
  const { t } = useLanguage();
  if (!data) return null;

  return (
    <div className="bg-[#F4F8F5] min-h-[75vh]">
      <section className="bg-white border-b border-[#DCE6DF] py-7 sm:py-10">
        <div className="container-site">
          <div className="space-y-1.5 max-w-2xl">
            <p className="section-kicker">{t.faq.kicker}</p>
            <h1 className="heading-page">{t.faq.heading}</h1>
            <p className="text-sm sm:text-base text-[#485951]">{t.faq.subtitle}</p>
          </div>
        </div>
      </section>
      <section className="py-7 sm:py-12">
        <div className="container-site">
          <div className="card-surface px-5 sm:px-6 py-2 max-w-4xl">
            <FaqAccordion faqs={data.faqs} />
          </div>
        </div>
      </section>
    </div>
  );
};

export const FinancialTransparencyPage: React.FC = () => {
  const { navigate } = useRouter();
  const { lang, t } = useLanguage();
  const { data } = useSiteData();
  const [summary, setSummary] = useState<{
    totals: {
      verified_donations_count: number;
      total_verified_paise: number;
      unique_donors_count: number;
    };
    campaigns: Array<{
      id: number;
      slug: string;
      title: string;
      goal_amount_paise: number;
      raised_amount_paise: number;
      progress_percent: number;
      verified_donor_count: number;
    }>;
    legalRegistrationSummary: string;
    taxExemptionVerified: boolean;
    taxExemptionNote: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const loadTransparency = async () => {
      try {
        const res = await fetch('/api/public/transparency');
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const json = await res.json();
          if (active) setSummary(json);
          return;
        }
      } catch {
        // Fall through to static snapshot
      }
      try {
        const staticRes = await fetch('/data/transparency.json');
        if (staticRes.ok) {
          const json = await staticRes.json();
          if (active) setSummary(json);
        }
      } catch {
        // Ignore
      }
    };
    void loadTransparency();
    return () => {
      active = false;
    };
  }, []);

  const stories = data?.impactStories || [];

  return (
    <div className="bg-[#F4F8F5] min-h-[75vh]">
      <section className="bg-white border-b border-[#DCE6DF] py-7 sm:py-10">
        <div className="container-site flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="section-kicker">{t.trust.kicker}</p>
            <h1 className="heading-page">{t.transparencyPage.heading}</h1>
            <p className="text-sm sm:text-base text-[#485951]">{t.transparencyPage.subtext}</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/verify-receipt')}
            className="btn-primary self-start sm:self-auto"
          >
            <FileCheck2 className="w-4 h-4" aria-hidden="true" />
            <span>{t.nav.verifyReceipt}</span>
          </button>
        </div>
      </section>

      {data && data.impactMetrics.length > 0 && (
        <ImpactStatsBand metrics={data.impactMetrics} />
      )}

      <section className="py-7 sm:py-12">
        <div className="container-site space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card-surface p-5">
              <p className="text-xs text-[#5B6D64]">{t.transparencyPage.totalVerified}</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#145C43] tabular-nums">
                {formatInrFromPaise(summary?.totals.total_verified_paise || 0)}
              </p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs text-[#5B6D64]">{t.transparencyPage.verifiedCount}</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#17241E] tabular-nums">
                {summary?.totals.verified_donations_count ?? 0}
              </p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs text-[#5B6D64]">{t.transparencyPage.uniqueDonors}</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#17241E] tabular-nums">
                {summary?.totals.unique_donors_count ?? 0}
              </p>
            </div>
          </div>

          <div className="card-surface p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#17241E]">
              {t.transparencyPage.campaignBreakdown}
            </h2>
            {!summary || summary.campaigns.length === 0 ? (
              <p className="text-sm text-[#485951]">{t.transparencyPage.emptyCampaigns}</p>
            ) : (
              <>
                {/* Mobile Stacked Cards (No sideways table scroll on phones) */}
                <div className="sm:hidden divide-y divide-[#EAF3EC]">
                  {summary.campaigns.map((c) => {
                    const matched = data?.campaigns.find((x) => x.id === c.id);
                    const label = matched ? getLocalizedCampaign(matched, lang).title : c.title;
                    return (
                      <div key={c.id} className="py-3.5 first:pt-1 last:pb-1 space-y-2">
                        <p className="font-semibold text-sm text-[#17241E]">{label}</p>
                        <div className="grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <span className="text-[#5B6D64] block">{t.transparencyPage.raisedCol}</span>
                            <span className="font-mono font-semibold text-[#145C43] tabular-nums">
                              {formatInrFromPaise(c.raised_amount_paise)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#5B6D64] block">{t.transparencyPage.goalCol}</span>
                            <span className="font-mono text-[#485951] tabular-nums">
                              {formatInrFromPaise(c.goal_amount_paise)}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-[#5B6D64] block">{t.transparencyPage.donorsCol}</span>
                            <span className="font-mono font-semibold text-[#17241E] tabular-nums">
                              {c.verified_donor_count}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="border-b border-[#DCE6DF] text-xs text-[#5B6D64]">
                      <tr>
                        <th className="py-2.5 pr-4 font-medium">{t.transparencyPage.campaignCol}</th>
                        <th className="py-2.5 pr-4 font-medium text-right">{t.transparencyPage.raisedCol}</th>
                        <th className="py-2.5 pr-4 font-medium text-right">{t.transparencyPage.goalCol}</th>
                        <th className="py-2.5 font-medium text-right">{t.transparencyPage.donorsCol}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAF3EC]">
                      {summary.campaigns.map((c) => {
                        const matched = data?.campaigns.find((x) => x.id === c.id);
                        const label = matched ? getLocalizedCampaign(matched, lang).title : c.title;
                        return (
                          <tr key={c.id}>
                            <td className="py-3 pr-4 font-medium text-[#17241E]">{label}</td>
                            <td className="py-3 pr-4 text-right font-mono font-semibold text-[#145C43] tabular-nums">
                              {formatInrFromPaise(c.raised_amount_paise)}
                            </td>
                            <td className="py-3 pr-4 text-right font-mono text-[#485951] tabular-nums">
                              {formatInrFromPaise(c.goal_amount_paise)}
                            </td>
                            <td className="py-3 text-right font-mono tabular-nums">
                              {c.verified_donor_count}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {stories.length > 0 && (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-semibold text-[#17241E]">
                {lang === 'hi' ? 'फ़ील्ड अपडेट और प्रभाव कहानियाँ' : 'Field Updates & Consented Impact Stories'}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {stories.map((story) => (
                  <article key={story.id} className="card-interactive overflow-hidden flex flex-col">
                    {story.image_url && (
                      <div className="aspect-[16/10] bg-[#EAF3EC]">
                        <ResilientImage src={story.image_url} alt={story.title} fallbackLabel={story.title} />
                      </div>
                    )}
                    <div className="p-5 space-y-1.5">
                      <p className="text-xs font-semibold text-[#145C43]">
                        {story.program_name}
                        {story.location ? ` · ${story.location}` : ''}
                      </p>
                      <h3 className="font-display text-base font-semibold text-[#17241E]">
                        {story.title}
                      </h3>
                      <p className="text-sm text-[#485951] leading-relaxed">{story.summary}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          <div className="card-surface p-5 sm:p-6 space-y-3 text-sm text-[#485951]">
            <h2 className="font-display text-lg font-semibold text-[#17241E]">
              {t.transparencyPage.regTitle}
            </h2>
            <p>{summary?.legalRegistrationSummary || t.transparencyPage.regEmpty}</p>
            {summary?.taxExemptionNote && <p className="text-xs pt-1">{summary.taxExemptionNote}</p>}
            <div className="pt-2 flex flex-wrap gap-3">
              <a
                href="/api/public/policies/transparency-policy/pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary !min-h-[42px] !py-1.5 !px-3.5 !text-xs"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Transparency Policy PDF</span>
              </a>
              <a
                href="/api/public/policies/donation-policy/pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary !min-h-[42px] !py-1.5 !px-3.5 !text-xs"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Donation Policy PDF</span>
              </a>
              <button
                type="button"
                onClick={() => navigate('/policies')}
                className="btn-secondary !min-h-[42px] !py-1.5 !px-3.5 !text-xs"
              >
                <span>{t.trust.links.allPolicies}</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export const LegalPolicyPage: React.FC<{ type: 'privacy' | 'terms' | 'refund' }> = ({ type }) => {
  const { data } = useSiteData();
  const { t } = useLanguage();
  if (!data) return null;

  const title =
    type === 'privacy'
      ? t.trust.links.privacy
      : type === 'terms'
      ? t.trust.links.terms
      : t.trust.links.refund;

  const body =
    type === 'privacy'
      ? data.settings.privacy_policy
      : type === 'terms'
      ? data.settings.terms_conditions
      : data.settings.refund_policy;

  return (
    <div className="bg-[#F4F8F5] min-h-[70vh]">
      <section className="bg-white border-b border-[#DCE6DF] py-7 sm:py-10">
        <div className="container-site space-y-1.5">
          <p className="section-kicker">{t.footer.policies}</p>
          <h1 className="heading-page">{title}</h1>
        </div>
      </section>

      <section className="py-7 sm:py-12">
        <div className="container-site">
          <div className="card-surface p-5 sm:p-8 max-w-3xl text-sm sm:text-base text-[#485951] leading-relaxed whitespace-pre-line">
            {body}
          </div>
        </div>
      </section>
    </div>
  );
};
