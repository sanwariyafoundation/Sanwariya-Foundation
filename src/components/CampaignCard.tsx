import React from 'react';
import { ArrowRight, Heart } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { getLocalizedCampaign } from '../i18n/campaignCopy';
import type { Campaign } from '../types';
import { formatInrFromPaise } from '../utils/format';
import { trackAnalyticsEvent } from '../utils/analyticsClient';
import { goToDonate } from '../utils/donateNav';
import { ResilientImage } from './ResilientImage';

interface CampaignCardProps {
  campaign: Campaign;
}

export const CampaignCard: React.FC<CampaignCardProps> = ({ campaign }) => {
  const { navigate } = useRouter();
  const { lang, t } = useLanguage();
  const localized = getLocalizedCampaign(campaign, lang);
  const remainingPaise = Math.max(0, campaign.goal_amount_paise - campaign.raised_amount_paise);

  return (
    <article className="card-interactive overflow-hidden flex flex-col h-full">
      <a
        href={`/campaigns/${campaign.slug}`}
        onClick={(e) => {
          e.preventDefault();
          trackAnalyticsEvent('campaign_card_click', {
            campaignId: campaign.id,
            campaignSlug: campaign.slug,
            metadata: { selection_source: 'card_image' },
          });
          navigate(`/campaigns/${campaign.slug}`);
        }}
        className="block aspect-[16/10] w-full bg-[#EAF3EC] overflow-hidden shrink-0"
      >
        <ResilientImage
          src={campaign.image_url}
          alt={localized.title}
          fallbackLabel={localized.title}
          className="w-full h-full object-cover object-center transition-transform duration-300 lg:hover:scale-[1.02]"
        />
      </a>

      <div className="p-4 sm:p-5 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
          <span className="font-semibold text-[#145C43] truncate">
            {localized.categoryName}
          </span>
          <span className="font-mono font-semibold text-[#7C5A18] tabular-nums shrink-0">
            {campaign.progress_percent}%
          </span>
        </div>

        <h3 className="font-display text-lg font-semibold text-[#17241E] leading-snug mb-1.5 line-clamp-2">
          <a
            href={`/campaigns/${campaign.slug}`}
            onClick={(e) => {
              e.preventDefault();
              trackAnalyticsEvent('campaign_card_click', {
                campaignId: campaign.id,
                campaignSlug: campaign.slug,
                metadata: { selection_source: 'card_title' },
              });
              navigate(`/campaigns/${campaign.slug}`);
            }}
            className="hover:text-[#145C43] transition-colors"
          >
            {localized.title}
          </a>
        </h3>

        <p className="text-sm text-[#485951] leading-relaxed line-clamp-2 mb-4">
          {localized.shortDescription}
        </p>

        {/* Verified Fundraising Figures & Progress */}
        <div className="mt-auto space-y-3 pt-3.5 border-t border-[#EAF3EC]">
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2 text-xs sm:text-sm">
            <div className="min-w-0">
              <span className="text-[11px] text-[#5B6D64] block">{t.campaigns.raised}</span>
              <span className="font-mono font-semibold text-[#145C43] tabular-nums block truncate">
                {formatInrFromPaise(campaign.raised_amount_paise)}
              </span>
            </div>
            <div className="text-center min-w-0">
              <span className="text-[11px] text-[#5B6D64] block">{t.campaigns.remaining}</span>
              <span className="font-mono font-medium text-[#485951] tabular-nums block truncate">
                {formatInrFromPaise(remainingPaise)}
              </span>
            </div>
            <div className="text-right min-w-0">
              <span className="text-[11px] text-[#5B6D64] block">{t.campaigns.goal}</span>
              <span className="font-mono font-medium text-[#17241E] tabular-nums block truncate">
                {formatInrFromPaise(campaign.goal_amount_paise)}
              </span>
            </div>
          </div>

          <div
            className="w-full h-2 bg-[#EAF3EC] rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={campaign.progress_percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={localized.title}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, campaign.progress_percent)}%`,
                backgroundColor: 'var(--brand-primary)',
              }}
            />
          </div>

          <div className="pt-1 flex flex-wrap items-center justify-between gap-2.5">
            <a
              href="/donate"
              onClick={(e) => {
                e.preventDefault();
                trackAnalyticsEvent('campaign_donate_click', {
                  campaignId: campaign.id,
                  campaignSlug: campaign.slug,
                  metadata: { selection_source: 'campaign_card_cta' },
                });
                goToDonate(navigate, { campaignId: campaign.id });
              }}
              className="btn-primary flex-1 min-w-[140px] !min-h-[44px] !py-2 !px-3.5"
            >
              <Heart className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
              <span>{t.campaigns.donateNow}</span>
            </a>
            <a
              href={`/campaigns/${campaign.slug}`}
              onClick={(e) => {
                e.preventDefault();
                trackAnalyticsEvent('campaign_card_click', {
                  campaignId: campaign.id,
                  campaignSlug: campaign.slug,
                  metadata: { selection_source: 'view_details' },
                });
                navigate(`/campaigns/${campaign.slug}`);
              }}
              className="inline-flex items-center justify-center gap-1 min-h-[44px] text-xs sm:text-sm font-semibold text-[#17241E] hover:text-[#145C43] px-2 rounded-lg whitespace-nowrap shrink-0 transition-colors"
            >
              <span>{t.campaigns.viewDetails}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
};
