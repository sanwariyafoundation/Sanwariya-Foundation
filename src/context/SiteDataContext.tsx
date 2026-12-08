import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { INITIAL_BOOTSTRAP_DATA } from '../data/initialBootstrap';
import type { BootstrapData } from '../types';

interface SiteDataContextValue {
  data: BootstrapData | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const SiteDataContext = createContext<SiteDataContextValue | null>(null);

function applyBrandVars(json: BootstrapData): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (json.settings.primary_color) {
    root.style.setProperty('--brand-primary', json.settings.primary_color);
  }
  if (json.settings.secondary_color) {
    root.style.setProperty('--brand-secondary', json.settings.secondary_color);
  }
  if (json.settings.accent_color) {
    root.style.setProperty('--brand-accent', json.settings.accent_color);
  }
}

async function fetchJsonSafely<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url);
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      return null;
    }
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export const SiteDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<BootstrapData | null>(INITIAL_BOOTSTRAP_DATA);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const live = await fetchJsonSafely<BootstrapData>('/api/public/bootstrap');
      const next = live ?? (await fetchJsonSafely<BootstrapData>('/data/bootstrap.json'));
      if (next) {
        setData(next);
        applyBrandVars(next);
      }
    } catch {
      // Initial static bootstrap remains active so rendering never blocks
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    applyBrandVars(INITIAL_BOOTSTRAP_DATA);
    void load();
  }, [load]);

  return (
    <SiteDataContext.Provider value={{ data, loading, error, refresh: load }}>
      {children}
    </SiteDataContext.Provider>
  );
};

export function useSiteData(): SiteDataContextValue {
  const ctx = useContext(SiteDataContext);
  if (!ctx) throw new Error('useSiteData must be used within SiteDataProvider');
  return ctx;
}
