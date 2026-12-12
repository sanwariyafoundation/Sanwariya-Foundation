const DONATE_PREFILL_KEY = 'sf_donate_prefill';

export interface DonatePrefill {
  campaignId?: number;
  amountRupees?: number;
}

export function setDonatePrefill(prefill?: DonatePrefill): void {
  if (typeof window === 'undefined') return;
  try {
    if (!prefill || (prefill.campaignId == null && prefill.amountRupees == null)) {
      window.sessionStorage.removeItem(DONATE_PREFILL_KEY);
      return;
    }
    window.sessionStorage.setItem(DONATE_PREFILL_KEY, JSON.stringify(prefill));
  } catch {
    // Ignore storage failures in restricted contexts
  }
}

export function consumeDonatePrefill(): DonatePrefill | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(DONATE_PREFILL_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(DONATE_PREFILL_KEY);
    const parsed = JSON.parse(raw) as DonatePrefill;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function goToDonate(navigate: (to: string) => void, prefill?: DonatePrefill): void {
  setDonatePrefill(prefill);
  navigate('/donate');
}
