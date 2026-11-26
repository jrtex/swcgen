import { createContext, useContext } from 'react';

/**
 * The campaign whose alias set applies to the current page, or undefined
 * outside campaigns (the global default set applies). Provided by App from
 * the route.
 */
export const AliasScopeContext = createContext<string | undefined>(undefined);

export const useAliasScope = () => useContext(AliasScopeContext);
