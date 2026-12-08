import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

interface RouterContextValue {
  pathname: string;
  search: string;
  hash: string;
  queryParams: URLSearchParams;
  navigate: (to: string, options?: { scrollToTop?: boolean }) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export const RouterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locationState, setLocationState] = useState(() => ({
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
    hash: window.location.hash || '',
  }));

  useEffect(() => {
    const onPopState = () => {
      setLocationState({
        pathname: window.location.pathname || '/',
        search: window.location.search || '',
        hash: window.location.hash || '',
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Scroll smoothly to target element only when an explicit hash route is active
  useEffect(() => {
    if (!locationState.hash) return;
    const id = locationState.hash.slice(1);
    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [locationState.pathname, locationState.hash]);

  const navigate = useCallback((to: string, options?: { scrollToTop?: boolean }) => {
    const url = new URL(to, window.location.origin);
    const nextPath = url.pathname;
    const nextSearch = url.search;
    const nextHash = url.hash;

    const routeChanged =
      nextPath !== window.location.pathname ||
      nextSearch !== window.location.search ||
      nextHash !== window.location.hash;

    if (routeChanged) {
      window.history.pushState({}, '', `${nextPath}${nextSearch}${nextHash}`);
      setLocationState({ pathname: nextPath, search: nextSearch, hash: nextHash });
      if (options?.scrollToTop !== false && !nextHash) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    } else if (nextHash) {
      const target = document.getElementById(nextHash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } else if (options?.scrollToTop !== false) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const queryParams = new URLSearchParams(locationState.search);

  return (
    <RouterContext.Provider
      value={{
        pathname: locationState.pathname,
        search: locationState.search,
        hash: locationState.hash,
        queryParams,
        navigate,
      }}
    >
      {children}
    </RouterContext.Provider>
  );
};

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used within RouterProvider');
  return ctx;
}
