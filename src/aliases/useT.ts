import { useMemo } from 'react';
import { useStore } from '../store';
import { compileAliases, entriesFor, scopedSetId, type Translate } from '.';
import { useAliasScope } from './scope';

/** The id of the alias set in effect on this page (null = Star Wars defaults). */
export function useScopedSetId(): string | null {
  const campaignId = useAliasScope();
  return useStore((s) => scopedSetId(s.settings.aliases, campaignId ? s.campaigns[campaignId] : undefined));
}

/** Translate function for the alias set in effect (identity for the Star Wars defaults). */
export function useT(): Translate {
  const setId = useScopedSetId();
  const entries = useStore((s) => entriesFor(s.settings.aliases, setId));
  return useMemo(() => compileAliases(entries), [entries]);
}
