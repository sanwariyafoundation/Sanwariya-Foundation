import React from 'react';
import { GalleryShowcase } from '../components/GalleryShowcase';
import { useLanguage } from '../context/LanguageContext';
import { useSiteData } from '../context/SiteDataContext';

export const GalleryPage: React.FC = () => {
  const { data } = useSiteData();
  const { t } = useLanguage();

  return (
    <div className="bg-[#F4F8F5] min-h-[75vh]">
      <section className="bg-white border-b border-[#DCE6DF] py-7 sm:py-10">
        <div className="container-site space-y-2 max-w-2xl">
          <p className="section-kicker">{t.sections.galleryKicker}</p>
          <h1 className="heading-page">{t.sections.galleryHeading}</h1>
          <p className="text-sm sm:text-base text-[#485951]">{t.sections.gallerySubtext}</p>
        </div>
      </section>

      <section className="py-7 sm:py-12">
        <div className="container-site">
          <GalleryShowcase items={data?.galleryItems || []} />
        </div>
      </section>
    </div>
  );
};
