import { newId } from '../model/character';

/**
 * Setting aliases: display-only term substitution so the SW5e mechanics can
 * be played in another setting ("Force" -> "Telekinetic", "Wookiee" -> ...).
 *
 * Aliasing never touches stored data: characters, slot ids and rules lookups
 * keep the canonical SW5e names. Only rendered text goes through `t()`.
 */

export interface AliasEntry {
  /** The SW5e term to replace. */
  from: string;
  /** What to show instead. */
  to: string;
  /**
   * Match whole words only (default). Also matches a plural "s"/"es" suffix,
   * which is carried over. When false, the term is replaced inside words too
   * ("forcecasting").
   */
  wholeWord: boolean;
}

export interface AliasPack {
  name: string;
  entries: AliasEntry[];
}

/** A saved, named alias set. */
export interface AliasSet extends AliasPack {
  id: string;
}

export interface AliasSettings {
  sets: AliasSet[];
  /** The set in use; null means the Star Wars defaults (no aliases). */
  activeId: string | null;
}

export type Translate = (s: string | null | undefined) => string;

export const DEFAULT_ALIASES: AliasSettings = { sets: [], activeId: null };

const e = (from: string, to: string, wholeWord = true): AliasEntry => ({ from, to, wholeWord });

/** A starting point for a non-Star Wars setting; meant to be edited. */
export const EXAMPLE_PACK: AliasPack = {
  name: 'Generic',
  entries: [
    e('SW5e', '5e'),
    e('Force', 'Telekinetic'),
    e('forcecasting', 'telekinetic casting', false),
    e('forcecaster', 'telekinetic caster', false),
    e('Tech', 'Gadget'),
    e('techcasting', 'gadget casting', false),
    e('techcaster', 'gadget caster', false),
    e('Lightsaber', 'Energy blade'),
    e('Jedi', 'Adept'),
    e('Sith', 'Dark adept'),
    e('Species', 'Ancestry'),
    e('Droid', 'Construct'),
    e('credits', 'gold'),
    e('blaster', 'energy gun'),
    e('starship', 'vessel'),
    e('galaxy', 'world'),
  ],
};

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const LETTER = /\p{L}/u;

/** Applies the casing of `match` to `alias`. */
function matchCase(match: string, alias: string): string {
  if (!LETTER.test(match)) return alias;
  const letters = [...match].filter((ch) => LETTER.test(ch));
  const allUpper = letters.every((ch) => ch === ch.toUpperCase() && ch !== ch.toLowerCase());
  const allLower = letters.every((ch) => ch === ch.toLowerCase() && ch !== ch.toUpperCase());
  if (allUpper && letters.length > 1) return alias.toUpperCase();
  if (allLower) return alias.toLowerCase();
  const first = letters[0];
  if (first === first.toUpperCase()) return alias.charAt(0).toUpperCase() + alias.slice(1);
  return alias;
}

const identity: Translate = (s) => s ?? '';

/**
 * Compiles alias entries into a single translate function. Longer terms win
 * over shorter ones ("Force Points" before "Force"); matching ignores case and
 * the replacement follows the matched text's casing.
 */
export function compileAliases(entries: AliasEntry[]): Translate {
  const active = entries
    .map((x) => ({ ...x, from: x.from.trim() }))
    .filter((x) => x.from.length > 0)
    .sort((a, b) => b.from.length - a.from.length);
  if (!active.length) return identity;

  // One capture group per entry (+1 for the plural suffix of whole-word ones).
  const groupIndex: { entry: AliasEntry; group: number; suffixGroup: number | null }[] = [];
  let group = 1;
  const parts = active.map((entry) => {
    const term = escapeRe(entry.from);
    if (entry.wholeWord) {
      groupIndex.push({ entry, group, suffixGroup: group + 1 });
      group += 2;
      return `(?<![\\p{L}\\p{N}_])(${term})((?:e?s)?)(?![\\p{L}\\p{N}_])`;
    }
    groupIndex.push({ entry, group, suffixGroup: null });
    group += 1;
    return `(${term})`;
  });
  const re = new RegExp(parts.join('|'), 'giu');

  return (s) => {
    if (!s) return '';
    return s.replace(re, (...args: unknown[]) => {
      for (const g of groupIndex) {
        const hit = args[g.group];
        if (typeof hit === 'string') {
          const suffix = g.suffixGroup !== null ? ((args[g.suffixGroup] as string | undefined) ?? '') : '';
          const out = matchCase(hit, g.entry.to);
          return out + (suffix && out === out.toUpperCase() && LETTER.test(out) ? suffix.toUpperCase() : suffix.toLowerCase());
        }
      }
      return args[0] as string;
    });
  };
}

/** Validates an imported pack. Throws an Error with a readable message. */
export function parsePack(json: unknown): AliasPack {
  if (!json || typeof json !== 'object') throw new Error('Not an alias pack: expected a JSON object.');
  const o = json as Record<string, unknown>;
  if (!Array.isArray(o.entries)) throw new Error('Not an alias pack: missing an "entries" list.');
  const entries = o.entries.map((x, i): AliasEntry => {
    const r = (x ?? {}) as Record<string, unknown>;
    if (typeof r.from !== 'string' || typeof r.to !== 'string') {
      throw new Error(`Entry ${i + 1} needs text "from" and "to" fields.`);
    }
    return { from: r.from, to: r.to, wholeWord: r.wholeWord !== false };
  });
  return { name: typeof o.name === 'string' && o.name.trim() ? o.name : 'Imported', entries };
}

const NO_ENTRIES: AliasEntry[] = [];

/** Entries of the set `setId` ([] for null = Star Wars defaults, or an unknown id). */
export function entriesFor(a: AliasSettings | undefined, setId: string | null): AliasEntry[] {
  if (!a || !setId) return NO_ENTRIES;
  return a.sets.find((x) => x.id === setId)?.entries ?? NO_ENTRIES;
}

/** Entries of the global (outside campaigns) set. */
export function activeEntries(a: AliasSettings | undefined): AliasEntry[] {
  return entriesFor(a, a?.activeId ?? null);
}

/**
 * The alias set in effect: inside a campaign, the campaign's own set (null =
 * Star Wars defaults); outside campaigns, the global default.
 */
export function scopedSetId(a: AliasSettings | undefined, campaign: { aliasSetId: string | null } | undefined): string | null {
  if (campaign) return campaign.aliasSetId;
  return a?.activeId ?? null;
}

/** `name`, or `name (2)`, `name (3)`, ... so it doesn't clash with `taken` (ignoring case). */
export function uniqueName(name: string, taken: string[]): string {
  const base = name.trim() || 'Untitled';
  const used = new Set(taken.map((n) => n.trim().toLowerCase()));
  if (!used.has(base.toLowerCase())) return base;
  for (let i = 2; ; i++) {
    const candidate = `${base} (${i})`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}

/** Converts stored alias settings from the single-pack shape ({ enabled, pack }) to sets. */
export function migrateAliases(old: unknown): AliasSettings {
  const o = (old ?? {}) as Record<string, unknown>;
  if (Array.isArray(o.sets)) return old as AliasSettings;
  try {
    const pack = parsePack(o.pack);
    if (!pack.entries.length) return DEFAULT_ALIASES;
    const set: AliasSet = { id: newId(), ...pack };
    return { sets: [set], activeId: o.enabled === true ? set.id : null };
  } catch {
    return DEFAULT_ALIASES;
  }
}
