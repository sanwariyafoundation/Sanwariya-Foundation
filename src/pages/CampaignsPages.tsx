import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  Heart,
  Search,
  Share2,
  Users,
} from 'lucide-react';
import { CampaignCard } from '../components/CampaignCard';
import { ResilientImage } from '../components/ResilientImage';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { getLocalizedCampaign } from '../i18n/campaignCopy';
import type { Campaign, RecentDonationPublic } from '../types';
import { formatDateShort, formatInrFromPaise } from '../utils/format';
import { trackAnalyticsEvent, trackCampaignVisitStatus } from '../utils/analyticsClient';
import { goToDonate } from '../utils/donateNav';
import { trackViewContent } from '../utils/metaPixel';

export const CampaignsListPage: React.FC = () => {
  const { data } = useSiteData();
  const { lang, t } = useLanguage();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const viewedListRef = useRef(false);

  useEffect(() => {
    if (viewedListRef.current) return;
    viewedListRef.current = true;
    trackAnalyticsEvent('campaign_list_view');
    trackViewContent({
      contentName: 'Sanwariya Foundation Campaigns',
      contentCategory: 'Campaigns',
      contentIds: ['all-campaigns'],
      contentType: 'product_group',
    });
  }, []);

  const campaigns = data?.campaigns || [];
  const categories = data?.categories || [];

  const filtered = campaigns.filter((c) => {
    const localized = getLocalizedCampaign(c, lang);
    const matchesCat = category === 'all' || c.category_slug === category;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      localized.title.toLowerCase().includes(q) ||
      localized.shortDescription.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  return (
    <div className="bg-[#F4F8F5] min-h-[75vh]">
      <section className="bg-white border-b border-[#DCE6DF] py-7 sm:py-10">
        <div className="container-site">
          <div className="space-y-2 max-w-2xl">
            <p className="section-kicker">{t.campaigns.kicker}</p>
            <h1 className="heading-page">{t.campaigns.sectionHeading}</h1>
            <p className="text-sm sm:text-base text-[#485951]">{t.campaigns.sectionSubtext}</p>
          </div>
        </div>
      </section>

      <section className="py-7 sm:py-12">
        <div className="container-site space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:overflow-visible sm:flex-wrap">
              <button
                type="button"
                onClick={() => setCategory('all')}
                className={`px-3.5 py-2 min-h-[42px] rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  category === 'all'
                    ? 'bg-[#145C43] text-white'
                    : 'bg-white border border-[#DCE6DF] text-[#485951] hover:text-[#145C43]'
                }`}
              >
                {t.campaigns.allCategories}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.slug)}
                  className={`px-3.5 py-2 min-h-[42px] rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    category === cat.slug
                      ? 'bg-[#145C43] text-white'
                      : 'bg-white border border-[#DCE6DF] text-[#485951] hover:text-[#145C43]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-[#5B6D64] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.campaigns.searchPlaceholder}
                aria-label={t.campaigns.searchPlaceholder}
                className="input-field !bg-white !pl-10"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="card-surface p-10 text-center">
              <p className="text-sm sm:text-base text-[#485951]">{t.campaigns.noCampaigns}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {filtered.map((campaign) => (
                <CampaignCard key={campaign.id} campaign={campaign} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export const CampaignDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { navigate } = useRouter();
  const { data } = useSiteData();
  const { lang, t } = useLanguage();
  const cachedCampaign = data?.campaigns.find((c) => c.slug === slug) || null;
  const [campaign, setCampaign] = useState<Campaign | null>(cachedCampaign);
  const [supporters, setSupporters] = useState<RecentDonationPublic[]>([]);
  const [loading, setLoading] = useState(!cachedCampaign);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const localMatch = data?.campaigns.find((c) => c.slug === slug) || null;
    if (localMatch) {
      setCampaign(localMatch);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);
    fetch(`/api/public/campaigns/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) {
          throw new Error('Campaign not found.');
        }
        return res.json() as Promise<{ campaign: Campaign; recentSupporters: RecentDonationPublic[] }>;
      })
      .then((json) => {
        if (!active) return;
        setCampaign(json.campaign);
        setSupporters(json.recentSupporters || []);
      })
      .catch((err) => {
        if (!active) return;
        if (!localMatch) {
          setError(err instanceof Error ? err.message : 'Unable to load campaign.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, data?.campaigns]);

  const viewedSlugRef = useRef<string>('');

  useEffect(() => {
    if (!campaign) return;
    const localized = getLocalizedCampaign(campaign, lang);
    document.title = `${localized.title} – ${t.orgName}`;
    if (viewedSlugRef.current !== campaign.slug) {
      viewedSlugRef.current = campaign.slug;
      const { isReturnVisit } = trackCampaignVisitStatus(campaign.slug);
      trackAnalyticsEvent(isReturnVisit ? 'campaign_return_visit' : 'campaign_detail_view', {
        campaignId: campaign.id,
        campaignSlug: campaign.slug,
      });
      if (isReturnVisit) {
        trackAnalyticsEvent('campaign_detail_view', {
          campaignId: campaign.id,
          campaignSlug: campaign.slug,
        });
      }
      trackViewContent({
        contentName: localized.title,
        contentCategory: localized.categoryName,
        contentIds: [campaign.slug],
        contentType: 'product',
      });
    }
  }, [campaign, lang, t.orgName]);

  if (loading) {
    return (
      <div className="container-site py-16 text-sm text-[#485951]">{t.outcomes.verifying}</div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="container-site py-16 text-center space-y-4">
        <h1 className="heading-section">{t.campaigns.noCampaigns}</h1>
        <button type="button" onClick={() => navigate('/campaigns')} className="btn-primary">
          {t.campaigns.backToList}
        </button>
      </div>
    );
  }

  const localized = getLocalizedCampaign(campaign, lang);
  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `${localized.title} — Support Sanwariya Foundation: ${shareUrl}`
  )}`;

  const relatedCampaigns = (data?.campaigns || [])
    .filter((c) => c.id !== campaign.id)
    .slice(0, 3);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      trackAnalyticsEvent('campaign_share_click', {
        campaignId: campaign.id,
        campaignSlug: campaign.slug,
        metadata: { share_channel: 'copy_link' },
      });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="py-6 sm:py-10 lg:py-12 bg-[#F4F8F5]">
      <div className="container-site space-y-6 sm:space-y-8">
        <button
          type="button"
          onClick={() => navigate('/campaigns')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#485951] hover:text-[#145C43] min-h-[44px] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.campaigns.backToList}</span>
        </button>

        {/* Hero Photo & Headline visible immediately on Mobile before Donation & Story columns */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center bg-white border border-[#DCE6DF] rounded-2xl p-4 sm:p-6 shadow-xs">
          <div className="lg:col-span-6 aspect-[16/10] w-full rounded-xl overflow-hidden border border-[#DCE6DF] bg-[#EAF3EC]">
            <ResilientImage
              src={campaign.image_url}
              alt={localized.title}
              fallbackLabel={localized.title}
              loading="eager"
            />
          </div>

          <div className="lg:col-span-6 space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <p className="section-kicker">{localized.categoryName}</p>
              {(campaign.start_date || campaign.end_date) && (
                <span className="inline-flex items-center gap-1 text-[#5B6D64]">
                  <Calendar className="w-3.5 h-3.5 text-[#145C43]" aria-hidden="true" />
                  <span>
                    {campaign.start_date ? formatDateShort(campaign.start_date) : 'Ongoing'}
                    {campaign.end_date ? ` – ${formatDateShort(campaign.end_date)}` : ''}
                  </span>
                </span>
              )}
            </div>
            <h1 className="heading-page">{localized.title}</h1>
            <p className="text-sm sm:text-base text-[#485951] leading-relaxed">{localized.shortDescription}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Donation Card: Shown FIRST below header on mobile (`order-1 lg:order-2`) */}
          <aside className="lg:col-span-5 order-1 lg:order-2 space-y-5 lg:sticky lg:top-22">
            <div className="card-surface p-5 sm:p-6 space-y-5">
              <div>
                <p className="text-xs font-medium text-[#5B6D64] mb-1">{t.campaigns.raised}</p>
                <p className="font-mono text-3xl font-semibold text-[#145C43] tabular-nums">
                  {formatInrFromPaise(campaign.raised_amount_paise)}
                </p>
                <p className="text-sm text-[#485951] mt-1 tabular-nums">
                  {t.campaigns.goal}: {formatInrFromPaise(campaign.goal_amount_paise)} (
                  {campaign.progress_percent}%)
                </p>
              </div>

              <div className="w-full h-2.5 bg-[#EAF3EC] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.min(100, campaign.progress_percent)}%`,
                    backgroundColor: 'var(--brand-primary)',
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-4 py-3 border-y border-[#EAF3EC] text-xs sm:text-sm">
                <div>
                  <span className="text-[#5B6D64] block">{t.campaigns.remaining}</span>
                  <span className="font-mono font-semibold text-[#17241E] tabular-nums">
                    {formatInrFromPaise(campaign.remaining_amount_paise)}
                  </span>
                </div>
                <div>
                  <span className="text-[#5B6D64] block">{t.campaigns.verifiedDonors}</span>
                  <span className="font-mono font-semibold text-[#17241E] tabular-nums inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-[#145C43]" /> {campaign.verified_donor_count}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[101, 251, 501, 1100].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      trackAnalyticsEvent('campaign_donate_click', {
                        campaignId: campaign.id,
                        campaignSlug: campaign.slug,
                        donationAmountInr: amt,
                        metadata: { selection_source: 'detail_quick_tier', preset_vs_custom: 'preset' },
                      });
                      goToDonate(navigate, { campaignId: campaign.id, amountRupees: amt });
                    }}
                    className="py-2.5 min-h-[44px] rounded-xl border border-[#DCE6DF] bg-[#F4F8F5] text-sm font-mono font-semibold text-[#17241E] hover:bg-[#145C43] hover:text-white hover:border-[#145C43] active:scale-[0.98] transition-all tabular-nums cursor-pointer"
                  >
                    ₹{amt.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>

              <a
                href="/donate"
                onClick={(e) => {
                  e.preventDefault();
                  trackAnalyticsEvent('campaign_donate_click', {
                    campaignId: campaign.id,
                    campaignSlug: campaign.slug,
                    metadata: { selection_source: 'detail_primary_cta' },
                  });
                  goToDonate(navigate, { campaignId: campaign.id });
                }}
                className="btn-primary w-full !min-h-[48px] text-base sm:text-sm"
              >
                <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>{t.campaigns.donateToThis}</span>
              </a>

              <div className="pt-2 border-t border-[#EAF3EC] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#5B6D64] font-medium inline-flex items-center gap-1.5">
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  {lang === 'hi' ? 'साझा करें:' : 'Share this cause:'}
                </span>
                <div className="flex items-center gap-2">
                  <a
                    href={whatsappShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackAnalyticsEvent('campaign_share_click', {
                        campaignId: campaign.id,
                        campaignSlug: campaign.slug,
                        metadata: { share_channel: 'whatsapp' },
                      })
                    }
                    className="px-3 py-2 min-h-[38px] inline-flex items-center rounded-lg border border-[#DCE6DF] bg-white hover:border-[#145C43] text-[#145C43] font-semibold"
                  >
                    WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 px-3 py-2 min-h-[38px] rounded-lg border border-[#DCE6DF] bg-white hover:border-[#145C43] text-[#17241E] font-medium cursor-pointer"
                  >
                    {copied ? <Check className="w-3 h-3 text-[#145C43]" /> : <Copy className="w-3 h-3" />}
                    <span>{copied ? 'Copied' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>
            </div>

            {supporters.length > 0 && (
              <div className="card-surface p-5 sm:p-6 space-y-3 hidden lg:block">
                <h2 className="font-display text-lg font-semibold text-[#17241E]">
                  {t.campaigns.recentSupporters}
                </h2>
                <div className="divide-y divide-[#EAF3EC]">
                  {supporters.map((s) => (
                    <div key={s.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                      <div>
                        <p className="font-medium text-[#17241E]">{s.display_name}</p>
                        <p className="text-xs text-[#5B6D64]">{formatDateShort(s.verified_at)}</p>
                      </div>
                      <span className="font-mono font-semibold text-[#145C43] tabular-nums">
                        {formatInrFromPaise(s.amount_paise)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>

          {/* Left Story & Clear 6-Question Structure */}
          <div className="lg:col-span-7 order-2 lg:order-1 space-y-6">
            <div className="card-surface p-5 sm:p-6 divide-y divide-[#EAF3EC]">
              <div className="pb-4">
                <h2 className="font-display text-lg font-semibold text-[#17241E] mb-1">
                  {t.campaigns.detailQuestions.whoTitle}
                </h2>
                <p className="text-sm sm:text-base text-[#485951] leading-relaxed">
                  {localized.who || t.campaigns.detailQuestions.whoDefault}
                </p>
              </div>
              <div className="py-4">
                <h2 className="font-display text-lg font-semibold text-[#17241E] mb-1">
                  {t.campaigns.detailQuestions.problemTitle}
                </h2>
                <p className="text-sm sm:text-base text-[#485951] leading-relaxed">
                  {localized.problem}
                </p>
              </div>
              <div className="py-4">
                <h2 className="font-display text-lg font-semibold text-[#17241E] mb-1">
                  {t.campaigns.detailQuestions.neededTitle}
                </h2>
                <p className="text-sm sm:text-base text-[#485951] leading-relaxed">
                  {localized.needed}
                </p>
              </div>
              <div className="py-4">
                <h2 className="font-display text-lg font-semibold text-[#17241E] mb-1">
                  {t.campaigns.detailQuestions.howUsedTitle}
                </h2>
                <p className="text-sm sm:text-base text-[#485951] leading-relaxed">
                  {localized.howUsed || t.campaigns.detailQuestions.howUsedDefault}
                </p>
              </div>
              <div className="py-4">
                <h2 className="font-display text-lg font-semibold text-[#17241E] mb-1">
                  {t.campaigns.detailQuestions.targetTitle}
                </h2>
                <p className="text-sm sm:text-base text-[#17241E] font-mono font-semibold tabular-nums">
                  {formatInrFromPaise(campaign.goal_amount_paise)}
                </p>
              </div>
              <div className="pt-4">
                <h2 className="font-display text-lg font-semibold text-[#17241E] mb-1">
                  {t.campaigns.detailQuestions.helpTitle}
                </h2>
                <p className="text-sm sm:text-base text-[#485951] leading-relaxed">
                  {t.campaigns.detailQuestions.helpDefault}
                </p>
              </div>
            </div>

            {supporters.length > 0 && (
              <div className="card-surface p-5 space-y-3 lg:hidden">
                <h2 className="font-display text-lg font-semibold text-[#17241E]">
                  {t.campaigns.recentSupporters}
                </h2>
                <div className="divide-y divide-[#EAF3EC]">
                  {supporters.map((s) => (
                    <div key={s.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                      <div>
                        <p className="font-medium text-[#17241E]">{s.display_name}</p>
                        <p className="text-xs text-[#5B6D64]">{formatDateShort(s.verified_at)}</p>
                      </div>
                      <span className="font-mono font-semibold text-[#145C43] tabular-nums">
                        {formatInrFromPaise(s.amount_paise)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {relatedCampaigns.length > 0 && (
          <div className="pt-6 border-t border-[#DCE6DF] space-y-5">
            <h2 className="heading-section">
              {lang === 'hi' ? 'अन्य सक्रिय अभियान' : 'Other Active Campaigns'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {relatedCampaigns.map((rel) => (
                <CampaignCard key={rel.id} campaign={rel} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
