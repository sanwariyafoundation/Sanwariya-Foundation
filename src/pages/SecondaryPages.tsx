import React, { useEffect, useState } from 'react';
import { ArrowRight, Clock, Heart, Mail, MapPin, Phone } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { FaqAccordion } from '../components/FaqAccordion';
import { ContactForm } from '../components/InteractiveForms';
import { ResilientImage } from '../components/ResilientImage';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { getLocalizedCampaign } from '../i18n/campaignCopy';
import { formatInrFromPaise } from '../utils/format';

export const AboutPage: React.FC = () => {
  const { navigate } = useRouter();
  const { data } = useSiteData();
  const { lang, t } = useLanguage();
  if (!data) return null;
  const { settings } = data;
  const missionCopy =
    lang === 'en' &&
    settings.mission_statement &&
    !settings.mission_statement.startsWith('To advance dignified access')
      ? settings.mission_statement
      : t.about.missionSummary;

  return (
    <div className="bg-[#FAF7F2]">
      <section className="bg-white border-b border-[#E6DFD3] py-8 sm:py-10">
        <div className="container-site">
          <div className="max-w-3xl space-y-2">
            <p className="section-kicker">{t.about.kicker}</p>
            <h1 className="heading-page">{t.about.pageTitle}</h1>
            <p className="text-base text-[#57534E] leading-relaxed">{t.about.p1}</p>
          </div>
        </div>
      </section>

      <section className="py-8 sm:py-12">
        <div className="container-site space-y-8">
          <div className="aspect-[16/9] max-h-[440px] w-full rounded-xl overflow-hidden border border-[#E6DFD3] bg-[#EBE6DF]">
            <ResilientImage
              src="/src/assets/images/about_foundation_supplies_1796193276396.jpg"
              alt={t.orgName}
              fallbackLabel={t.orgName}
              loading="eager"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-4 text-base text-[#57534E] leading-relaxed">
              <h2 className="heading-section">{t.about.heading}</h2>
              <p>{t.about.p2}</p>
              <p>
                <strong className="text-[#1C1917]">{t.about.missionLabel}: </strong>
                {missionCopy}
              </p>
              {settings.vision_statement && (
                <p>
                  <strong className="text-[#1C1917]">{t.about.visionLabel}: </strong>
                  {lang === 'en' &&
                  !settings.vision_statement.startsWith('A compassionate, self-reliant society')
                    ? settings.vision_statement
                    : t.about.p1}
                </p>
              )}
            </div>

            <aside className="lg:col-span-5 card-surface p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                  {t.about.governanceTitle}
                </h3>
                <BrandMark
                  logoUrl={settings.logo_url}
                  orgName={t.orgName}
                  variant="full"
                  size="sm"
                />
              </div>
              <dl className="space-y-3 text-sm border-t border-[#F3EEE5] pt-3">
                <div>
                  <dt className="text-xs text-[#78716C]">{t.about.orgLabel}</dt>
                  <dd className="font-medium text-[#1C1917]">{t.orgName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#78716C]">{t.about.regLabel}</dt>
                  <dd className="text-[#57534E]">
                    {settings.legal_registration_summary || t.about.regFallback}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#78716C]">{t.about.taxLabel}</dt>
                  <dd className="text-[#57534E]">
                    {settings.tax_exemption_verified ? t.about.taxVerified : t.about.taxUnverified}
                  </dd>
                </div>
              </dl>
              <button
                type="button"
                onClick={() => navigate('/donate')}
                className="btn-primary w-full"
              >
                <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>{t.about.supportBtn}</span>
              </button>
            </aside>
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
    lang === 'en' &&
    settings.mission_statement &&
    !settings.mission_statement.startsWith('To advance dignified access')
      ? settings.mission_statement
      : t.about.missionSummary;

  return (
    <div className="bg-[#FAF7F2] min-h-[70vh]">
      <section className="bg-white border-b border-[#E6DFD3] py-8 sm:py-10">
        <div className="container-site space-y-1.5">
          <p className="section-kicker">{t.about.kicker}</p>
          <h1 className="heading-page">{t.about.heading}</h1>
        </div>
      </section>

      <section className="py-8 sm:py-12">
        <div className="container-site grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="card-surface p-6 space-y-2">
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              {t.about.missionLabel}
            </h2>
            <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">{missionCopy}</p>
          </div>
          <div className="card-surface p-6 space-y-2">
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              {t.about.visionLabel}
            </h2>
            <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
              {lang === 'en' &&
              settings.vision_statement &&
              !settings.vision_statement.startsWith('A compassionate, self-reliant society')
                ? settings.vision_statement
                : t.about.p1}
            </p>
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
    <div className="bg-[#FAF7F2] min-h-[75vh]">
      <section className="bg-white border-b border-[#E6DFD3] py-8 sm:py-10">
        <div className="container-site flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="section-kicker">{t.causes.kicker}</p>
            <h1 className="heading-page">{t.causes.heading}</h1>
            <p className="text-sm sm:text-base text-[#57534E]">{t.causes.subheading}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {t.causes.focusAreas.map((area) => (
              <a
                key={area.id}
                href={`/our-work#${area.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/our-work#${area.id}`);
                }}
                className="btn-secondary !min-h-[40px] !py-1.5 !px-3.5 !text-xs sm:!text-sm"
              >
                {area.kicker}
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="py-8 sm:py-12 border-b border-[#E6DFD3]">
        <div className="container-site space-y-6">
          {t.causes.focusAreas.map((area, index) => (
            <article
              key={area.id}
              id={area.id}
              className="scroll-mt-24 card-surface overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-center"
            >
              <div
                className={`lg:col-span-5 aspect-[16/10] w-full h-full bg-[#EBE6DF] overflow-hidden ${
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
              <div className={`lg:col-span-7 p-6 sm:p-8 space-y-4 ${index % 2 === 1 ? 'lg:order-1' : ''}`}>
                <p className="section-kicker">{area.kicker}</p>
                <h2 className="heading-section">{area.title}</h2>
                <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">{area.summary}</p>
                <ul className="space-y-2 text-sm text-[#1C1917]">
                  {area.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#063582] mt-2 shrink-0" />
                      <span className="text-[#57534E]">{point}</span>
                    </li>
                  ))}
                </ul>
                <div className="pt-2 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('/donate')}
                    className="btn-primary"
                  >
                    <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>{t.nav.donateNow}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/campaigns')}
                    className="btn-secondary"
                  >
                    <span>{t.causes.viewCampaigns}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="py-8 sm:py-12 bg-white">
        <div className="container-site">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {t.causes.items.map((cause) => (
              <article key={cause.slug} className="card-surface overflow-hidden flex flex-col group">
                <div className="aspect-[4/3] bg-[#EBE6DF] overflow-hidden">
                  <ResilientImage
                    src={cause.image}
                    alt={cause.title}
                    fallbackLabel={cause.title}
                    className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="p-4 sm:p-5 flex flex-col flex-1">
                  <h3 className="font-display text-base sm:text-lg font-semibold text-[#1C1917] mb-1">
                    {cause.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed flex-1 mb-3">
                    {cause.desc}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate('/campaigns')}
                    className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#063582] hover:underline underline-offset-4 self-start py-1 cursor-pointer"
                  >
                    <span>{t.causes.viewCampaigns}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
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
      settings?.office_address ||
      settings?.contact_hours
  );

  return (
    <div className="bg-[#FAF7F2] min-h-[75vh]">
      <section className="bg-white border-b border-[#E6DFD3] py-8 sm:py-10">
        <div className="container-site">
          <div className="space-y-1.5 max-w-2xl">
            <p className="section-kicker">{t.contact.kicker}</p>
            <h1 className="heading-page">{t.contact.heading}</h1>
            <p className="text-sm sm:text-base text-[#57534E]">{t.contact.subtext}</p>
          </div>
        </div>
      </section>

      <section className="py-8 sm:py-12">
        <div className="container-site grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-4">
            {hasContactInfo && (
              <div className="card-surface p-5 sm:p-6 space-y-4 text-sm">
                {settings?.contact_phone && (
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-[#063582] mt-1 shrink-0" />
                    <div>
                      <span className="text-xs text-[#78716C] block">{t.contact.phoneLabel}</span>
                      <a href={`tel:${settings.contact_phone}`} className="font-medium text-[#1C1917] hover:underline">
                        {settings.contact_phone}
                      </a>
                    </div>
                  </div>
                )}
                {settings?.contact_email && (
                  <div className="flex items-start gap-3">
                    <Mail className="w-4 h-4 text-[#063582] mt-1 shrink-0" />
                    <div>
                      <span className="text-xs text-[#78716C] block">{t.contact.emailLabel}</span>
                      <a href={`mailto:${settings.contact_email}`} className="font-medium text-[#1C1917] hover:underline break-all">
                        {settings.contact_email}
                      </a>
                    </div>
                  </div>
                )}
                {settings?.office_address && (
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#063582] mt-1 shrink-0" />
                    <div>
                      <span className="text-xs text-[#78716C] block">{t.contact.addressLabel}</span>
                      <span className="font-medium text-[#1C1917]">{settings.office_address}</span>
                    </div>
                  </div>
                )}
                {settings?.contact_hours && (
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
            <div className="card-surface p-5 space-y-2 text-sm text-[#57534E]">
              <p className="font-semibold text-[#1C1917]">{t.trust.pillars[3].title}</p>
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
    <div className="bg-[#FAF7F2] min-h-[75vh]">
      <section className="bg-white border-b border-[#E6DFD3] py-8 sm:py-10">
        <div className="container-site">
          <div className="space-y-1.5 max-w-2xl">
            <p className="section-kicker">{t.faq.kicker}</p>
            <h1 className="heading-page">{t.faq.heading}</h1>
            <p className="text-sm sm:text-base text-[#57534E]">{t.faq.subtitle}</p>
          </div>
        </div>
      </section>
      <section className="py-8 sm:py-12">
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

  return (
    <div className="bg-[#FAF7F2] min-h-[75vh]">
      <section className="bg-white border-b border-[#E6DFD3] py-8 sm:py-10">
        <div className="container-site">
          <div className="space-y-1.5 max-w-2xl">
            <p className="section-kicker">{t.trust.kicker}</p>
            <h1 className="heading-page">{t.transparencyPage.heading}</h1>
            <p className="text-sm sm:text-base text-[#57534E]">{t.transparencyPage.subtext}</p>
          </div>
        </div>
      </section>

      <section className="py-8 sm:py-12">
        <div className="container-site space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card-surface p-5">
              <p className="text-xs text-[#78716C]">{t.transparencyPage.totalVerified}</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#063582] tabular-nums">
                {formatInrFromPaise(summary?.totals.total_verified_paise || 0)}
              </p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs text-[#78716C]">{t.transparencyPage.verifiedCount}</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
                {summary?.totals.verified_donations_count ?? 0}
              </p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs text-[#78716C]">{t.transparencyPage.uniqueDonors}</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
                {summary?.totals.unique_donors_count ?? 0}
              </p>
            </div>
          </div>

          <div className="card-surface p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#1C1917]">
              {t.transparencyPage.campaignBreakdown}
            </h2>
            {!summary || summary.campaigns.length === 0 ? (
              <p className="text-sm text-[#57534E]">{t.transparencyPage.emptyCampaigns}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-[#E6DFD3] text-xs text-[#78716C]">
                    <tr>
                      <th className="py-2.5 pr-4 font-medium">{t.transparencyPage.campaignCol}</th>
                      <th className="py-2.5 pr-4 font-medium text-right">{t.transparencyPage.raisedCol}</th>
                      <th className="py-2.5 pr-4 font-medium text-right">{t.transparencyPage.goalCol}</th>
                      <th className="py-2.5 font-medium text-right">{t.transparencyPage.donorsCol}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3EEE5]">
                    {summary.campaigns.map((c) => {
                      const matched = data?.campaigns.find((x) => x.id === c.id);
                      const label = matched ? getLocalizedCampaign(matched, lang).title : c.title;
                      return (
                        <tr key={c.id}>
                          <td className="py-3 pr-4 font-medium text-[#1C1917]">{label}</td>
                          <td className="py-3 pr-4 text-right font-mono font-semibold text-[#063582] tabular-nums">
                            {formatInrFromPaise(c.raised_amount_paise)}
                          </td>
                          <td className="py-3 pr-4 text-right font-mono text-[#57534E] tabular-nums">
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
            )}
          </div>

          <div className="card-surface p-6 space-y-2 text-sm text-[#57534E]">
            <h2 className="font-display text-lg font-semibold text-[#1C1917]">
              {t.transparencyPage.regTitle}
            </h2>
            <p>{summary?.legalRegistrationSummary || t.transparencyPage.regEmpty}</p>
            {summary?.taxExemptionNote && <p className="text-xs pt-1">{summary.taxExemptionNote}</p>}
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
    <div className="bg-[#FAF7F2] min-h-[70vh]">
      <section className="bg-white border-b border-[#E6DFD3] py-8 sm:py-10">
        <div className="container-site space-y-1.5">
          <p className="section-kicker">{t.footer.policies}</p>
          <h1 className="heading-page">{title}</h1>
        </div>
      </section>

      <section className="py-8 sm:py-12">
        <div className="container-site">
          <div className="card-surface p-6 sm:p-8 max-w-3xl text-sm sm:text-base text-[#57534E] leading-relaxed whitespace-pre-line">
            {body}
          </div>
        </div>
      </section>
    </div>
  );
};
