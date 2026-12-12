import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { FaqItem } from '../types';

export const FaqAccordion: React.FC<{ faqs: FaqItem[] }> = ({ faqs }) => {
  const { lang, t } = useLanguage();
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const displayItems =
    lang === 'hi'
      ? t.faq.items.map((item, idx) => ({ id: idx + 1, question: item.q, answer: item.a }))
      : faqs.length > 0
      ? faqs
      : t.faq.items.map((item, idx) => ({ id: idx + 1, question: item.q, answer: item.a }));

  return (
    <div className="divide-y divide-[#DCE6DF] border-y border-[#DCE6DF]">
      {displayItems.map((faq, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={faq.id}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              className="w-full py-4 min-h-[54px] text-left flex items-center justify-between gap-4 hover:text-[#145C43] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#145C43] cursor-pointer"
            >
              <span className="font-medium text-sm sm:text-base text-[#17241E]">{faq.question}</span>
              <ChevronDown
                className={`w-4 h-4 text-[#485951] shrink-0 transition-transform duration-200 ${
                  isOpen ? 'rotate-180 text-[#145C43]' : ''
                }`}
                aria-hidden="true"
              />
            </button>
            {isOpen && (
              <div className="pb-4 pr-6 sm:pr-8 text-sm text-[#485951] leading-relaxed">
                {faq.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
