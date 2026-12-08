import React, { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export const ContactForm: React.FC = () => {
  const { t } = useLanguage();
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          phone: form.phone,
          email: form.email,
          subject: 'Website Enquiry',
          message: form.message,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok) throw new Error(json.error || t.donatePage.errors.generic);
      setSuccessMsg(t.contact.successMsg);
      setForm({ name: '', phone: '', email: '', message: '' });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.donatePage.errors.generic);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="card-surface p-5 sm:p-6 space-y-3.5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label htmlFor="cnt-name" className="block text-xs sm:text-sm font-medium text-[#1C1917] mb-1">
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
          <label htmlFor="cnt-phone" className="block text-xs sm:text-sm font-medium text-[#1C1917] mb-1">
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

      <div>
        <label htmlFor="cnt-email" className="block text-xs sm:text-sm font-medium text-[#1C1917] mb-1">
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
        <label htmlFor="cnt-message" className="block text-xs sm:text-sm font-medium text-[#1C1917] mb-1">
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
          className="input-field !min-h-[88px]"
        />
      </div>

      {error && (
        <p
          role="alert"
          className="text-xs sm:text-sm font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5"
        >
          {error}
        </p>
      )}
      {successMsg && (
        <div
          role="status"
          className="flex items-start gap-2 text-xs sm:text-sm font-medium text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg px-3.5 py-2.5"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      <button type="submit" disabled={submitting} className="btn-primary w-full sm:w-auto">
        <Send className="w-4 h-4" aria-hidden="true" />
        <span>{submitting ? t.contact.sending : t.contact.sendBtn}</span>
      </button>
    </form>
  );
};
