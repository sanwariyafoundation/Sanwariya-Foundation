import React, { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export const ContactForm: React.FC = () => {
  const { lang, t } = useLanguage();
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    reason: 'General Inquiry',
    subject: '',
    message: '',
  });
  const [consentAccepted, setConsentAccepted] = useState(true);
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (!consentAccepted) {
      setError('Please accept the privacy consent checkbox before sending.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          phone: form.phone,
          email: form.email,
          reason: form.reason,
          subject: form.subject || form.reason,
          message: form.message,
          consentAccepted,
          website,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok) throw new Error(json.error || t.donatePage.errors.generic);
      setSuccessMsg(t.contact.successMsg);
      setForm({
        name: '',
        phone: '',
        email: '',
        reason: 'General Inquiry',
        subject: '',
        message: '',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.donatePage.errors.generic);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="card-surface p-5 sm:p-6 space-y-3.5">
      <div className="hidden" aria-hidden="true">
        <label htmlFor="cnt-website">Website</label>
        <input
          id="cnt-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label htmlFor="cnt-name" className="block text-xs sm:text-sm font-medium text-[#17241E] mb-1">
            {t.contact.nameLabel}
          </label>
          <input
            id="cnt-name"
            type="text"
            required
            autoComplete="name"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder={t.contact.namePlaceholder}
            className="input-field"
          />
        </div>
        <div>
          <label htmlFor="cnt-phone" className="block text-xs sm:text-sm font-medium text-[#17241E] mb-1">
            {t.contact.phoneInputLabel}
          </label>
          <input
            id="cnt-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={form.phone}
            onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            placeholder={t.contact.phonePlaceholder}
            className="input-field"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label htmlFor="cnt-email" className="block text-xs sm:text-sm font-medium text-[#17241E] mb-1">
            {t.contact.emailInputLabel}
          </label>
          <input
            id="cnt-email"
            type="email"
            inputMode="email"
            required
            autoComplete="email"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            placeholder="name@example.com"
            className="input-field"
          />
        </div>
        <div>
          <label htmlFor="cnt-reason" className="block text-xs sm:text-sm font-medium text-[#17241E] mb-1">
            {lang === 'hi' ? 'संपर्क का कारण' : 'Reason for Contact'}
          </label>
          <select
            id="cnt-reason"
            value={form.reason}
            onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
            className="input-field"
          >
            <option value="General Inquiry">General Inquiry</option>
            <option value="Donation & Receipt Query">Donation & Receipt Query</option>
            <option value="Volunteer Inquiry">Volunteer Inquiry</option>
            <option value="Campaign Support">Campaign Support</option>
            <option value="Partnership / CSR Collaboration">Partnership / CSR Collaboration</option>
            <option value="Grievance / Feedback">Grievance / Feedback</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="cnt-subject" className="block text-xs sm:text-sm font-medium text-[#17241E] mb-1">
          {lang === 'hi' ? 'विषय *' : 'Subject *'}
        </label>
        <input
          id="cnt-subject"
          type="text"
          required
          minLength={3}
          value={form.subject}
          onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
          placeholder={lang === 'hi' ? 'अपने संदेश का विषय लिखें' : 'Brief subject of your enquiry'}
          className="input-field"
        />
      </div>

      <div>
        <label htmlFor="cnt-message" className="block text-xs sm:text-sm font-medium text-[#17241E] mb-1">
          {t.contact.messageLabel}
        </label>
        <textarea
          id="cnt-message"
          rows={3}
          required
          minLength={10}
          value={form.message}
          onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
          placeholder={t.contact.messagePlaceholder}
          className="input-field !min-h-[96px]"
        />
      </div>

      <label className="flex items-start gap-2.5 text-xs text-[#485951] py-1 cursor-pointer">
        <input
          type="checkbox"
          checked={consentAccepted}
          onChange={(e) => setConsentAccepted(e.target.checked)}
          className="mt-0.5 w-4 h-4 accent-[#145C43]"
        />
        <span>
          {lang === 'hi'
            ? 'मैं साँवरिया फाउंडेशन को अपनी संपर्क जानकारी पर उत्तर देने की सहमति देता/देती हूँ।'
            : 'I agree to the Privacy Policy and allow Sanwariya Foundation to respond to this enquiry.'}
        </span>
      </label>

      {error && (
        <p
          role="alert"
          className="text-xs sm:text-sm font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5"
        >
          {error}
        </p>
      )}
      {successMsg && (
        <div
          role="status"
          className="flex items-start gap-2 text-xs sm:text-sm font-medium text-[#145C43] bg-[#EAF3EC] border border-[#BFD3C4] rounded-xl px-3.5 py-2.5"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      <button type="submit" disabled={submitting} className="btn-primary w-full sm:w-auto !min-h-[48px]">
        <Send className="w-4 h-4" aria-hidden="true" />
        <span>{submitting ? t.contact.sending : t.contact.sendBtn}</span>
      </button>
    </form>
  );
};
