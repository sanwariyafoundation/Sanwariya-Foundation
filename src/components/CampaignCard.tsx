import React from 'react';
import { ArrowRight, Heart } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { getLocalizedCampaign } from '../i18n/campaignCopy';
import type { Campaign } from '../types';
import { formatInrFromPaise } from '../utils/format';
import { ResilientImage } from './ResilientImage';

interface CampaignCardProps {
  campaign: Campaign;
}

export const CampaignCard: React.FC<CampaignCardProps> = ({ campaign }) => {
  const { navigate } = useRouter();
  const { lang, t } = useLanguage();
  const localized = getLocalizedCampaign(campaign, lang);

  return (
    <article className="card-surface overflow-hidden flex flex-col h-full">
      <a
        href={`/campaigns/${campaign.slug}`}
        onClick={(e) => {
          e.preventDefault();
          navigate(`/campaigns/${campaign.slug}`);
        }}
        className="block aspect-[16/10] w-full bg-[#EBE6DF] overflow-hidden shrink-0"
      >
        <ResilientImage
          src={campaign.image_url}
          alt={localized.title}
          fallbackLabel={localized.title}
          className="w-full h-full object-cover object-center transition-transform duration-300 hover:scale-[1.02]"
        />
      </a>

      <div className="p-5 flex flex-col flex-1">
        <p className="text-xs font-semibold text-[#063582] mb-1">
          {localized.categoryName}
        </p>

        <h3 className="font-display text-lg font-semibold text-[#1C1917] leading-snug mb-1.5 line-clamp-2">
          <a
            href={`/campaigns/${campaign.slug}`}
            onClick={(e) => {
              e.preventDefault();
              navigate(`/campaigns/${campaign.slug}`);
            }}
            className="hover:text-[#063582] transition-colors"
          >
            {localized.title}
          </a>
        </h3>

        <p className="text-sm text-[#57534E] leading-relaxed line-clamp-2 mb-4">
          {localized.shortDescription}
        </p>

        {/* Verified Fundraising Figures & Progress */}
        <div className="mt-auto space-y-3 pt-3.5 border-t border-[#F3EEE5]">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <div>
              <span className="text-xs text-[#78716C] block">{t.campaigns.raised}</span>
              <span className="font-mono font-semibold text-[#063582] tabular-nums">
                {formatInrFromPaise(campaign.raised_amount_paise)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-xs text-[#78716C] block">{t.campaigns.goal}</span>
              <span className="font-mono font-medium text-[#1C1917] tabular-nums">
                {formatInrFromPaise(campaign.goal_amount_paise)}
              </span>
            </div>
          </div>

          <div
            className="w-full h-2 bg-[#EBE6DF] rounded-full overflow-hidden"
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

          <div className="pt-1 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigate(`/donate?campaign=${campaign.id}`)}
              className="btn-primary flex-1 !min-h-[42px] !py-2 !px-3.5"
            >
              <Heart className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>{t.campaigns.donateNow}</span>
            </button>
            <a
              href={`/campaigns/${campaign.slug}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(`/campaigns/${campaign.slug}`);
              }}
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#1C1917] hover:text-[#063582] py-2 px-1 whitespace-nowrap shrink-0 transition-colors"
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
