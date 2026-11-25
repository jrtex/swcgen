import { useMemo } from 'react';
import { useStore } from '../store';
import { activeEntries, compileAliases, type Translate } from '.';

/** The active alias set's translate function (identity for the Star Wars defaults). */
export function useT(): Translate {
  const entries = useStore((s) => activeEntries(s.settings.aliases));
  return useMemo(() => compileAliases(entries), [entries]);
}
