import { useMemo } from 'react';
import { useStore } from '../store';
import { compileAliases, type Translate } from '.';

const EMPTY: never[] = [];

/** The active setting's translate function (identity when aliases are off). */
export function useT(): Translate {
  const aliases = useStore((s) => s.settings.aliases);
  const entries = aliases?.enabled ? aliases.pack.entries : EMPTY;
  return useMemo(() => compileAliases(entries), [entries]);
}
