import React, { useState } from 'react';
import { CheckCircle2, Mail } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export const NewsletterSection: React.FC = () => {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/public/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, website }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok) throw new Error(json.error || 'Unable to subscribe.');
      setSuccessMsg(json.message || t.sections.newsletterSuccess);
      setEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to subscribe.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label={t.sections.newsletterHeading}
      className="section-pad bg-[#145C43] text-white border-t border-[#0F4733]"
    >
      <div className="container-site max-w-4xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-lg">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#D6A84F]">
              {t.sections.newsletterKicker}
            </p>
            <h2 className="font-display text-2xl sm:text-[1.85rem] font-semibold text-white leading-[1.2]">
              {t.sections.newsletterHeading}
            </h2>
            <p className="text-sm text-[#E8F0E9]/90 leading-relaxed">
              {t.sections.newsletterSubtext}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="w-full lg:max-w-md space-y-2.5">
            <div className="hidden" aria-hidden="true">
              <label htmlFor="nl-website">Website</label>
              <input
                id="nl-website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <label htmlFor="nl-email" className="sr-only">
                {t.sections.newsletterEmailPlaceholder}
              </label>
              <div className="relative flex-1">
                <Mail className="w-4 h-4 text-[#485951] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="nl-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.sections.newsletterEmailPlaceholder}
                  className="w-full pl-10 pr-3.5 py-2.5 min-h-[48px] rounded-xl bg-white text-[#17241E] text-base sm:text-sm placeholder:text-[#5B6D64] focus:outline-none focus:ring-2 focus:ring-[#F0C869]"
                />
              </div>
              <button type="submit" disabled={submitting} className="btn-gold !min-h-[48px] !px-6">
                <span>{submitting ? '...' : t.sections.newsletterBtn}</span>
              </button>
            </div>

            {error && <p className="text-xs text-[#FECACA]">{error}</p>}
            {successMsg && (
              <p className="text-xs text-[#EBF5EE] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#F0C869] shrink-0" />
                <span>{successMsg}</span>
              </p>
            )}
          </form>
        </div>
      </div>
    </section>
  );
};
