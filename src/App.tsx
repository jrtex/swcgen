import { useEffect } from 'react';
import { useRoute, href } from './router';
import { useStore } from './store';
import Roster from './pages/Roster';
import Builder from './pages/Builder';
import Sheet from './pages/Sheet';
import Settings from './pages/Settings';
import Campaign from './pages/Campaign';
import { useScopedSetId, useT } from './aliases/useT';
import { AliasScopeContext } from './aliases/scope';
import type { Route } from './router';

/** The campaign whose alias set applies on this route, or undefined (global default). */
function useScopeFor(route: Route): string | undefined {
  return useStore((s) => {
    if (route.page === 'campaign') return s.campaigns[route.id] ? route.id : undefined;
    if (route.page === 'builder' || route.page === 'sheet') {
      const cid = s.characters[route.id]?.campaignId;
      return cid && s.campaigns[cid] ? cid : undefined;
    }
    return undefined;
  });
}

export default function App() {
  const route = useRoute();
  const scope = useScopeFor(route);
  return (
    <AliasScopeContext.Provider value={scope}>
      <Shell route={route} />
    </AliasScopeContext.Provider>
  );
}

function Shell({ route }: { route: Route }) {
  const theme = useStore((s) => s.settings.theme);
  const setSettings = useStore((s) => s.setSettings);
  const t = useT();
  const setId = useScopedSetId();
  const setName = useStore((s) => (setId ? s.settings.aliases.sets.find((x) => x.id === setId)?.name : undefined));
  const campaignName = useStore((s) => {
    const cid = route.page === 'campaign' ? route.id : route.page === 'builder' || route.page === 'sheet' ? s.characters[route.id]?.campaignId : null;
    return cid ? s.campaigns[cid]?.name : undefined;
  });
  const badge = setName && (campaignName ? `${setName} · ${campaignName}` : setName);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Expand all <details> when printing so feature/power text is included, then restore.
  useEffect(() => {
    let opened: HTMLDetailsElement[] = [];
    const before = () => {
      opened = [...document.querySelectorAll('details:not([open])')] as HTMLDetailsElement[];
      opened.forEach((el) => (el.open = true));
    };
    const after = () => {
      opened.forEach((el) => (el.open = false));
      opened = [];
    };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="no-print border-b border-line bg-panel/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <a href={href.roster()} className="flex items-center gap-2.5">
            <svg viewBox="0 0 32 32" className="h-7 w-7 text-accent" aria-hidden>
              <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="2.5" />
              <circle cx="16" cy="16" r="4" fill="currentColor" />
              <path d="M16 3v6M16 23v6M3 16h6M23 16h6" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <span className="font-mono text-sm uppercase tracking-[0.2em]">
              {t('SW5e')} <span className="text-accent">Character Builder</span>
            </span>
          </a>
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
          {badge && (
            <span className="badge max-w-[12rem] truncate border-accent/50 text-accent" title={`Alias set in use: ${badge}`}>
              {badge}
            </span>
          )}
          <a className="btn" href={href.settings()} aria-current={route.page === 'settings' ? 'page' : undefined}>
            ⚙ Settings
          </a>
          <button
            className="btn"
            onClick={() => setSettings({ theme: theme === 'dark' ? 'light' : 'dark' })}
            aria-label="Toggle light/dark theme"
          >
            {theme === 'dark' ? '☀ Light' : '☾ Dark'}
          </button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        {route.page === 'roster' && <Roster />}
        {route.page === 'builder' && <Builder id={route.id} step={route.step} />}
        {route.page === 'sheet' && <Sheet id={route.id} />}
        {route.page === 'campaign' && <Campaign id={route.id} />}
        {route.page === 'settings' && <Settings />}
      </main>
      <footer className="no-print border-t border-line py-4 text-center text-xs text-muted">
        Rules content from{' '}
        <a className="underline hover:text-accent" href="https://sw5e.com" target="_blank" rel="noreferrer">
          SW5e.com
        </a>{' '}
        (fan-made, non-commercial). Star Wars is a trademark of Lucasfilm Ltd. Not affiliated.
      </footer>
    </div>
  );
}
