import { useEffect, useState } from 'react';
import { STEPS, type StepId } from './rules';

export type Route =
  | { page: 'roster' }
  | { page: 'builder'; id: string; step: StepId }
  | { page: 'sheet'; id: string }
  | { page: 'campaign'; id: string }
  | { page: 'settings' };

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] === 'build' && parts[1]) {
    const step = STEPS.find((s) => s.id === parts[2])?.id ?? 'species';
    return { page: 'builder', id: parts[1], step };
  }
  if (parts[0] === 'sheet' && parts[1]) return { page: 'sheet', id: parts[1] };
  if (parts[0] === 'campaign' && parts[1]) return { page: 'campaign', id: parts[1] };
  if (parts[0] === 'settings') return { page: 'settings' };
  return { page: 'roster' };
}

export const href = {
  roster: () => '#/',
  build: (id: string, step: StepId = 'species') => `#/build/${encodeURIComponent(id)}/${step}`,
  sheet: (id: string) => `#/sheet/${encodeURIComponent(id)}`,
  campaign: (id: string) => `#/campaign/${encodeURIComponent(id)}`,
  settings: () => '#/settings',
};

export function navigate(to: string) {
  window.location.hash = to;
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const on = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
