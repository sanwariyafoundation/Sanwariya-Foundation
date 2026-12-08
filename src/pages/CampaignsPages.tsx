import React, { useEffect, useState } from 'react';
import { ArrowLeft, Heart, Search, Users } from 'lucide-react';
import { CampaignCard } from '../components/CampaignCard';
import { ResilientImage } from '../components/ResilientImage';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { getLocalizedCampaign } from '../i18n/campaignCopy';
import type { Campaign, RecentDonationPublic } from '../types';
import { formatDateShort, formatInrFromPaise } from '../utils/format';

export const CampaignsListPage: React.FC = () => {
  const { data } = useSiteData();
  const { lang, t } = useLanguage();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');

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
    <div className="bg-[#FAF7F2] min-h-[75vh]">
      <section className="bg-white border-b border-[#E6DFD3] py-8 sm:py-10">
        <div className="container-site">
          <div className="space-y-2 max-w-2xl">
            <p className="section-kicker">{t.campaigns.kicker}</p>
            <h1 className="heading-page">{t.campaigns.sectionHeading}</h1>
            <p className="text-sm sm:text-base text-[#57534E]">{t.campaigns.sectionSubtext}</p>
          </div>
        </div>
      </section>

      <section className="py-8 sm:py-12">
        <div className="container-site space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCategory('all')}
                className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                  category === 'all'
                    ? 'bg-[#063582] text-white'
                    : 'bg-white border border-[#E6DFD3] text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {t.campaigns.allCategories}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.slug)}
                  className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    category === cat.slug
                      ? 'bg-[#063582] text-white'
                      : 'bg-white border border-[#E6DFD3] text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
              <p className="text-sm sm:text-base text-[#57534E]">{t.campaigns.noCampaigns}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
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

  useEffect(() => {
    if (!campaign) return;
    const localized = getLocalizedCampaign(campaign, lang);
    document.title = `${localized.title} – ${t.orgName}`;
  }, [campaign, lang, t.orgName]);

  if (loading) {
    return (
      <div className="container-site py-16 text-sm text-[#57534E]">
        {t.outcomes.verifying}
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="container-site py-16 text-center space-y-4">
        <h1 className="heading-section">{t.campaigns.noCampaigns}</h1>
        <button
          type="button"
          onClick={() => navigate('/campaigns')}
          className="btn-primary"
        >
          {t.campaigns.backToList}
        </button>
      </div>
    );
  }

  const localized = getLocalizedCampaign(campaign, lang);

  return (
    <div className="py-8 sm:py-12 bg-[#FAF7F2]">
      <div className="container-site space-y-6">
        <button
          type="button"
          onClick={() => navigate('/campaigns')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#57534E] hover:text-[#1C1917] min-h-[40px] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.campaigns.backToList}</span>
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Story & Clear 6-Question Structure */}
          <div className="lg:col-span-7 space-y-6">
            <div className="aspect-[16/10] w-full rounded-xl overflow-hidden border border-[#E6DFD3] bg-[#EBE6DF]">
              <ResilientImage
                src={campaign.image_url}
                alt={localized.title}
                fallbackLabel={localized.title}
                loading="eager"
              />
            </div>

            <div className="space-y-2.5">
              <p className="section-kicker">{localized.categoryName}</p>
              <h1 className="heading-page">{localized.title}</h1>
              <p className="text-base text-[#57534E] leading-relaxed">{localized.shortDescription}</p>
            </div>

            <div className="card-surface p-5 sm:p-6 divide-y divide-[#F3EEE5]">
              <div className="pb-4">
                <h2 className="font-display text-lg font-semibold text-[#1C1917] mb-1">
                  {t.campaigns.detailQuestions.whoTitle}
                </h2>
                <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
                  {localized.who || t.campaigns.detailQuestions.whoDefault}
                </p>
              </div>
              <div className="py-4">
                <h2 className="font-display text-lg font-semibold text-[#1C1917] mb-1">
                  {t.campaigns.detailQuestions.problemTitle}
                </h2>
                <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
                  {localized.problem}
                </p>
              </div>
              <div className="py-4">
                <h2 className="font-display text-lg font-semibold text-[#1C1917] mb-1">
                  {t.campaigns.detailQuestions.neededTitle}
                </h2>
                <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
                  {localized.needed}
                </p>
              </div>
              <div className="py-4">
                <h2 className="font-display text-lg font-semibold text-[#1C1917] mb-1">
                  {t.campaigns.detailQuestions.howUsedTitle}
                </h2>
                <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
                  {localized.howUsed || t.campaigns.detailQuestions.howUsedDefault}
                </p>
              </div>
              <div className="py-4">
                <h2 className="font-display text-lg font-semibold text-[#1C1917] mb-1">
                  {t.campaigns.detailQuestions.targetTitle}
                </h2>
                <p className="text-sm sm:text-base text-[#1C1917] font-mono font-semibold tabular-nums">
                  {formatInrFromPaise(campaign.goal_amount_paise)}
                </p>
              </div>
              <div className="pt-4">
                <h2 className="font-display text-lg font-semibold text-[#1C1917] mb-1">
                  {t.campaigns.detailQuestions.helpTitle}
                </h2>
                <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
                  {t.campaigns.detailQuestions.helpDefault}
                </p>
              </div>
            </div>
          </div>

          {/* Right Donation Card */}
          <aside className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
            <div className="card-surface p-5 sm:p-6 space-y-5">
              <div>
                <p className="text-xs font-medium text-[#78716C] mb-1">{t.campaigns.raised}</p>
                <p className="font-mono text-3xl font-semibold text-[#063582] tabular-nums">
                  {formatInrFromPaise(campaign.raised_amount_paise)}
                </p>
                <p className="text-sm text-[#57534E] mt-1 tabular-nums">
                  {t.campaigns.goal}: {formatInrFromPaise(campaign.goal_amount_paise)} (
                  {campaign.progress_percent}%)
                </p>
              </div>

              <div className="w-full h-2.5 bg-[#EBE6DF] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.min(100, campaign.progress_percent)}%`,
                    backgroundColor: 'var(--brand-primary)',
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-4 py-3 border-y border-[#F3EEE5] text-xs sm:text-sm">
                <div>
                  <span className="text-[#78716C] block">{t.campaigns.remaining}</span>
                  <span className="font-mono font-semibold text-[#1C1917] tabular-nums">
                    {formatInrFromPaise(campaign.remaining_amount_paise)}
                  </span>
                </div>
                <div>
                  <span className="text-[#78716C] block">{t.campaigns.verifiedDonors}</span>
                  <span className="font-mono font-semibold text-[#1C1917] tabular-nums inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-[#063582]" /> {campaign.verified_donor_count}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {[100, 200, 500, 1000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => navigate(`/donate?campaign=${campaign.id}&amount=${amt}`)}
                    className="py-2.5 min-h-[42px] rounded-lg border border-[#D5CDBF] bg-[#FAF7F2] text-xs font-mono font-semibold text-[#1C1917] hover:bg-[#063582] hover:text-white hover:border-[#063582] transition-colors tabular-nums cursor-pointer"
                  >
                    ₹{amt}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => navigate(`/donate?campaign=${campaign.id}`)}
                className="btn-primary w-full !min-h-[48px] !text-base sm:!text-sm"
              >
                <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>{t.campaigns.donateToThis}</span>
              </button>
            </div>

            {supporters.length > 0 && (
              <div className="card-surface p-5 sm:p-6 space-y-3">
                <h2 className="font-display text-lg font-semibold text-[#1C1917]">
                  {t.campaigns.recentSupporters}
                </h2>
                <div className="divide-y divide-[#F3EEE5]">
                  {supporters.map((s) => (
                    <div key={s.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                      <div>
                        <p className="font-medium text-[#1C1917]">{s.display_name}</p>
                        <p className="text-xs text-[#78716C]">{formatDateShort(s.verified_at)}</p>
                      </div>
                      <span className="font-mono font-semibold text-[#063582] tabular-nums">
                        {formatInrFromPaise(s.amount_paise)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};
