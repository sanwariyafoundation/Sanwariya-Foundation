import React, { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Heart } from 'lucide-react';
import { CampaignCard } from '../components/CampaignCard';
import { ResilientImage } from '../components/ResilientImage';
import { PROGRAMS_CATALOG } from '../config/programsData';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { goToDonate } from '../utils/donateNav';
import { trackViewContent } from '../utils/metaPixel';

export const ProgramsListPage: React.FC = () => {
  const { navigate } = useRouter();
  const { lang, t } = useLanguage();
  const viewedListRef = useRef(false);

  useEffect(() => {
    if (viewedListRef.current) return;
    viewedListRef.current = true;
    trackViewContent({
      contentName: 'Sanwariya Foundation Programs',
      contentCategory: 'Programs',
      contentIds: ['all-programs'],
      contentType: 'product_group',
    });
  }, []);

  return (
    <div className="bg-[#F4F8F5] min-h-[75vh]">
      <section className="bg-white border-b border-[#DCE6DF] py-7 sm:py-10">
        <div className="container-site space-y-2 max-w-2xl">
          <p className="section-kicker">{t.sections.programsKicker}</p>
          <h1 className="heading-page">{t.sections.programsHeading}</h1>
          <p className="text-sm sm:text-base text-[#485951]">{t.sections.programsSubtext}</p>
        </div>
      </section>

      <section className="py-7 sm:py-12">
        <div className="container-site space-y-6">
          {PROGRAMS_CATALOG.map((prog, idx) => {
            const title = lang === 'hi' ? prog.titleHi : prog.title;
            const desc = lang === 'hi' ? prog.shortDescHi : prog.shortDesc;
            return (
              <article
                key={prog.slug}
                id={prog.slug}
                className="scroll-mt-24 card-surface overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-center"
              >
                <div
                  className={`lg:col-span-5 aspect-[16/10] w-full h-full bg-[#EAF3EC] overflow-hidden ${
                    idx % 2 === 1 ? 'lg:order-2' : ''
                  }`}
                >
                  <ResilientImage
                    src={prog.image}
                    alt={title}
                    fallbackLabel={title}
                    loading={idx === 0 ? 'eager' : 'lazy'}
                  />
                </div>

                <div className={`lg:col-span-7 p-5 sm:p-8 space-y-4 ${idx % 2 === 1 ? 'lg:order-1' : ''}`}>
                  <p className="section-kicker">{prog.categoryMatch}</p>
                  <h2 className="heading-section">{title}</h2>
                  <p className="text-sm sm:text-base text-[#485951] leading-relaxed">{desc}</p>
                  <ul className="space-y-2 text-sm text-[#485951]">
                    {prog.activities.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-[#145C43] mt-0.5 shrink-0" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-2 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => navigate(`/programs/${prog.slug}`)}
                      className="btn-primary"
                    >
                      <span>{t.causes.exploreArea}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <a
                      href="/donate"
                      onClick={(e) => {
                        e.preventDefault();
                        goToDonate(navigate);
                      }}
                      className="btn-secondary"
                    >
                      <Heart className="w-4 h-4" aria-hidden="true" />
                      <span>{t.nav.donateNow}</span>
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export const ProgramDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { navigate } = useRouter();
  const { data } = useSiteData();
  const { lang, t } = useLanguage();

  const program = PROGRAMS_CATALOG.find((p) => p.slug === slug);
  const viewedProgramRef = useRef<string>('');

  useEffect(() => {
    if (!program || viewedProgramRef.current === program.slug) return;
    viewedProgramRef.current = program.slug;
    trackViewContent({
      contentName: lang === 'hi' ? program.titleHi : program.title,
      contentCategory: program.categoryMatch,
      contentIds: [program.slug],
      contentType: 'product_group',
    });
  }, [program, lang]);

  if (!program) {
    return (
      <div className="container-site py-20 text-center space-y-4">
        <h1 className="heading-section">Program Not Found</h1>
        <button type="button" onClick={() => navigate('/programs')} className="btn-primary">
          View All Programs
        </button>
      </div>
    );
  }

  const title = lang === 'hi' ? program.titleHi : program.title;
  const desc = lang === 'hi' ? program.shortDescHi : program.shortDesc;

  const relatedCampaigns = (data?.campaigns || []).filter((c) => {
    const cat = (c.category_name || '').toLowerCase();
    return (
      cat.includes(program.categoryMatch.toLowerCase()) ||
      program.categoryMatch.toLowerCase().includes(cat) ||
      (program.slug === 'animal-welfare' && cat.includes('gau'))
    );
  });

  return (
    <div className="bg-[#F4F8F5] min-h-[75vh]">
      <section className="bg-white border-b border-[#DCE6DF] py-7 sm:py-10">
        <div className="container-site space-y-4">
          <button
            type="button"
            onClick={() => navigate('/programs')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#485951] hover:text-[#145C43] min-h-[44px] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{t.nav.workSublinks.allWork}</span>
          </button>
          <div className="max-w-3xl space-y-2">
            <p className="section-kicker">{program.categoryMatch}</p>
            <h1 className="heading-page">{title}</h1>
            <p className="text-sm sm:text-base text-[#485951] leading-relaxed">{desc}</p>
          </div>
        </div>
      </section>

      <section className="py-7 sm:py-12">
        <div className="container-site space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-8 items-start">
            <div className="lg:col-span-5 aspect-[4/3] rounded-2xl overflow-hidden border border-[#DCE6DF] bg-[#EAF3EC]">
              <ResilientImage src={program.image} alt={title} fallbackLabel={title} loading="eager" />
            </div>

            <div className="lg:col-span-7 card-surface p-5 sm:p-7 space-y-5">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#17241E] mb-1.5">
                  Program Overview
                </h2>
                <p className="text-sm sm:text-base text-[#485951] leading-relaxed">
                  {program.overview}
                </p>
              </div>

              <div>
                <h3 className="font-display text-lg font-semibold text-[#17241E] mb-1">
                  Who Benefits
                </h3>
                <p className="text-sm text-[#485951] leading-relaxed">{program.whoBenefits}</p>
              </div>

              <div>
                <h3 className="font-display text-lg font-semibold text-[#17241E] mb-2">
                  Key Ground Activities
                </h3>
                <ul className="space-y-2 text-sm text-[#485951]">
                  {program.activities.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#145C43] mt-0.5 shrink-0" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-2 border-t border-[#EAF3EC] space-y-3">
                <p className="text-sm text-[#17241E] font-medium">{program.howDonationsHelp}</p>
                <div className="flex flex-wrap gap-3">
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
                  <button
                    type="button"
                    onClick={() => navigate('/volunteer')}
                    className="btn-secondary"
                  >
                    <span>{t.sections.volunteerHeading}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {relatedCampaigns.length > 0 && (
            <div className="space-y-5">
              <h2 className="heading-section">Active Campaigns in {program.categoryMatch}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {relatedCampaigns.map((c) => (
                  <CampaignCard key={c.id} campaign={c} />
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
