import React, { useState } from 'react';
import { CheckCircle2, UserPlus } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const INTEREST_OPTIONS = [
  'Food Distribution',
  'Education & Learning',
  'Healthcare Outreach',
  'Women Empowerment',
  'Community Development',
  'Animal Welfare & Gau Seva',
];

export const VolunteerForm: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { lang } = useLanguage();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [age, setAge] = useState('');
  const [selectedInterests, setSelectedInterests] = useState<string[]>(['Animal Welfare & Gau Seva']);
  const [skills, setSkills] = useState('');
  const [availability, setAvailability] = useState('Weekends');
  const [message, setMessage] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(true);
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const toggleInterest = (item: string) => {
    setSelectedInterests((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (!consentAccepted) {
      setError('Please confirm your volunteer consent before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/public/volunteers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          city,
          state,
          age,
          interestArea: selectedInterests.join(', ') || 'General Support',
          skills,
          availability,
          message,
          consentAccepted,
          website,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok) throw new Error(json.error || 'Unable to submit volunteer application.');
      setSuccessMsg(
        json.message ||
          'Thank you for applying to volunteer with Sanwariya Foundation. Our team will reach out soon.'
      );
      setFullName('');
      setEmail('');
      setPhone('');
      setCity('');
      setState('');
      setAge('');
      setSkills('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="card-surface p-5 sm:p-6 space-y-4">
      <div className="hidden" aria-hidden="true">
        <label htmlFor="vol-website">Website</label>
        <input
          id="vol-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label htmlFor="vol-name" className="block text-xs sm:text-sm font-medium text-[#17241E] mb-1">
            {lang === 'hi' ? 'पूरा नाम *' : 'Full Name *'}
          </label>
          <input
            id="vol-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={lang === 'hi' ? 'अपना पूरा नाम लिखें' : 'Enter your full name'}
            className="input-field"
          />
        </div>
        <div>
          <label htmlFor="vol-phone" className="block text-xs sm:text-sm font-medium text-[#17241E] mb-1">
            {lang === 'hi' ? 'मोबाइल नंबर *' : 'Mobile Number *'}
          </label>
          <input
            id="vol-phone"
            type="tel"
            inputMode="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="10-digit mobile number"
            className="input-field"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="sm:col-span-1">
          <label htmlFor="vol-email" className="block text-xs sm:text-sm font-medium text-[#17241E] mb-1">
            {lang === 'hi' ? 'ईमेल पता *' : 'Email Address *'}
          </label>
          <input
            id="vol-email"
            type="email"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className="input-field"
          />
        </div>
        <div>
          <label htmlFor="vol-city" className="block text-xs sm:text-sm font-medium text-[#17241E] mb-1">
            {lang === 'hi' ? 'शहर / गाँव *' : 'City / Town *'}
          </label>
          <input
            id="vol-city"
            type="text"
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City or village"
            className="input-field"
          />
        </div>
        <div>
          <label htmlFor="vol-state" className="block text-xs sm:text-sm font-medium text-[#17241E] mb-1">
            {lang === 'hi' ? 'राज्य' : 'State'}
          </label>
          <input
            id="vol-state"
            type="text"
            value={state}
            onChange={(e) => setState(e.target.value)}
            placeholder="e.g. Rajasthan, Delhi"
            className="input-field"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div>
          <label htmlFor="vol-age" className="block text-xs sm:text-sm font-medium text-[#17241E] mb-1">
            {lang === 'hi' ? 'आयु (वैकल्पिक)' : 'Age (Optional)'}
          </label>
          <input
            id="vol-age"
            type="number"
            min={14}
            max={100}
            value={age}
            onChange={(e) => setAge(e.target.value)}
            placeholder="18+"
            className="input-field"
          />
        </div>
        <div>
          <label htmlFor="vol-avail" className="block text-xs sm:text-sm font-medium text-[#17241E] mb-1">
            {lang === 'hi' ? 'उपलब्धता' : 'Availability'}
          </label>
          <select
            id="vol-avail"
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
            className="input-field"
          >
            <option value="Weekends">Weekends</option>
            <option value="Weekdays">Weekdays</option>
            <option value="Events & Drives Only">Events & Drives Only</option>
            <option value="Flexible / Remote">Flexible / Remote</option>
          </select>
        </div>
        <div>
          <label htmlFor="vol-skills" className="block text-xs sm:text-sm font-medium text-[#17241E] mb-1">
            {lang === 'hi' ? 'कौशल (वैकल्पिक)' : 'Skills (Optional)'}
          </label>
          <input
            id="vol-skills"
            type="text"
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            placeholder="Coordination, first-aid, design..."
            className="input-field"
          />
        </div>
      </div>

      <div>
        <span className="block text-xs sm:text-sm font-medium text-[#17241E] mb-2">
          {lang === 'hi' ? 'सेवा के क्षेत्र चुनें' : 'Areas of Interest'}
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {INTEREST_OPTIONS.map((opt) => {
            const checked = selectedInterests.includes(opt);
            return (
              <label
                key={opt}
                className={`flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-xl border text-xs sm:text-sm cursor-pointer transition-colors ${
                  checked
                    ? 'bg-[#EAF3EC] border-[#145C43] text-[#145C43] font-medium'
                    : 'bg-white border-[#DCE6DF] text-[#485951] hover:border-[#145C43]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleInterest(opt)}
                  className="w-4 h-4 accent-[#145C43] shrink-0"
                />
                <span>{opt}</span>
              </label>
            );
          })}
        </div>
      </div>

      {!compact && (
        <div>
          <label htmlFor="vol-intro" className="block text-xs sm:text-sm font-medium text-[#17241E] mb-1">
            {lang === 'hi' ? 'संक्षिप्त परिचय' : 'Short Introduction (Optional)'}
          </label>
          <textarea
            id="vol-intro"
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell us how you would like to contribute..."
            className="input-field !min-h-[88px]"
          />
        </div>
      )}

      <label className="flex items-start gap-2.5 text-xs text-[#485951] py-1 cursor-pointer">
        <input
          type="checkbox"
          checked={consentAccepted}
          onChange={(e) => setConsentAccepted(e.target.checked)}
          className="mt-0.5 w-4 h-4 accent-[#145C43]"
        />
        <span>
          {lang === 'hi'
            ? 'मैं साँवरिया फाउंडेशन की स्वयंसेवक नीति और गोपनीयता नीति के अंतर्गत अपनी जानकारी साझा करने की सहमति देता/देती हूँ।'
            : 'I confirm the accuracy of my details and consent to Sanwariya Foundation contacting me regarding volunteer initiatives in accordance with the Volunteer Policy & Privacy Policy.'}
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
        <UserPlus className="w-4 h-4" aria-hidden="true" />
        <span>
          {submitting
            ? lang === 'hi'
              ? 'सबमिट हो रहा है...'
              : 'Submitting...'
            : lang === 'hi'
            ? 'स्वयंसेवक आवेदन भेजें'
            : 'Submit Volunteer Application'}
        </span>
      </button>
    </form>
  );
};
