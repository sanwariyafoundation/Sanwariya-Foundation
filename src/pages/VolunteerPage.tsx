import React from 'react';
import { CheckCircle2, HeartHandshake } from 'lucide-react';
import { VolunteerForm } from '../components/VolunteerForm';
import { useLanguage } from '../context/LanguageContext';

export const VolunteerPage: React.FC = () => {
  const { lang, t } = useLanguage();

  const reasons =
    lang === 'hi'
      ? [
          'सत्यापित स्थानीय भोजन वितरण, आवारा श्वान आहार और गौ सेवा अभियानों में भाग लें।',
          'सामुदायिक स्वास्थ्य शिविरों और बच्चों की स्कूल किट पहल का समर्थन करें।',
          'फोटोग्राफी, डिज़ाइन, दस्तावेज़ीकरण या समन्वय जैसे दूरस्थ कौशल से योगदान दें।',
          'हमारी स्वयंसेवक नीति और सुरक्षा मानकों के तहत व्यवस्थित मार्गदर्शन प्राप्त करें।',
        ]
      : [
          'Participate in verified local food distribution, stray dog feeding, and Gau Seva drives.',
          'Support community health outreach camps and children’s school kit initiatives.',
          'Contribute remote skills such as photography, design, documentation, or coordination.',
          'Receive structured orientation guided by our Volunteer Policy and Safeguarding standards.',
        ];

  return (
    <div className="bg-[#F4F8F5] min-h-[75vh]">
      <section className="bg-white border-b border-[#DCE6DF] py-7 sm:py-10">
        <div className="container-site space-y-2 max-w-2xl">
          <p className="section-kicker">{t.sections.volunteerKicker}</p>
          <h1 className="heading-page">{t.sections.volunteerHeading}</h1>
          <p className="text-sm sm:text-base text-[#485951]">{t.sections.volunteerSubtext}</p>
        </div>
      </section>

      <section className="py-7 sm:py-12">
        <div className="container-site grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-8 items-start">
          <aside className="lg:col-span-5 space-y-4">
            <div className="card-surface p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2 text-[#145C43]">
                <HeartHandshake className="w-5 h-5" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold text-[#17241E]">
                  {lang === 'hi' ? 'हमारे साथ स्वयंसेवा क्यों करें?' : 'Why Volunteer With Us?'}
                </h2>
              </div>
              <ul className="space-y-2.5 text-sm text-[#485951]">
                {reasons.map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#145C43] mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          <div className="lg:col-span-7">
            <VolunteerForm />
          </div>
        </div>
      </section>
    </div>
  );
};
