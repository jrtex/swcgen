import { ABILITIES, type Ability } from './types';

export const SCHEMA_VERSION = 1;

/**
 * A character stores only the player's *choices*. Everything shown on the
 * sheet is derived from these via src/rules.
 *
 * `choices` is keyed by choice-slot id (see src/rules/slots.ts). Each value is
 * the list of picked option ids (skill names, ability names, power names,
 * free-text entries, ...).
 */
export interface Character {
  id: string;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
  level: 1;
  speciesId: string | null;
  classId: string | null;
  backgroundId: string | null;
  featId: string | null;
  baseScores: Record<Ability, number | null>;
  choices: Record<string, string[]>;
  details: CharacterDetails;
}

export interface CharacterDetails {
  name: string;
  personalityTraits: string;
  ideal: string;
  bond: string;
  flaw: string;
  age: string;
  height: string;
  weight: string;
  skin: string;
  hair: string;
  eyes: string;
  alignment: string;
  backstory: string;
}

export const EMPTY_DETAILS: CharacterDetails = {
  name: '',
  personalityTraits: '',
  ideal: '',
  bond: '',
  flaw: '',
  age: '',
  height: '',
  weight: '',
  skin: '',
  hair: '',
  eyes: '',
  alignment: '',
  backstory: '',
};

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function createCharacter(): Character {
  const now = new Date().toISOString();
  return {
    id: newId(),
    schemaVersion: SCHEMA_VERSION,
    createdAt: now,
    updatedAt: now,
    level: 1,
    speciesId: null,
    classId: null,
    backgroundId: null,
    featId: null,
    baseScores: Object.fromEntries(ABILITIES.map((a) => [a, null])) as Record<Ability, number | null>,
    choices: {},
    details: { ...EMPTY_DETAILS },
  };
}

/** Validates/normalizes an imported object into a Character, or throws. */
export function parseCharacter(input: unknown): Character {
  if (!input || typeof input !== 'object') throw new Error('Not a character object');
  const o = input as Partial<Character>;
  if (o.schemaVersion !== SCHEMA_VERSION) throw new Error(`Unsupported schemaVersion: ${String(o.schemaVersion)}`);
  const base = createCharacter();
  const str = (v: unknown) => (typeof v === 'string' ? v : null);
  const scores = { ...base.baseScores };
  for (const a of ABILITIES) {
    const v = o.baseScores?.[a];
    scores[a] = typeof v === 'number' && Number.isFinite(v) ? v : null;
  }
  const choices: Record<string, string[]> = {};
  if (o.choices && typeof o.choices === 'object') {
    for (const [k, v] of Object.entries(o.choices)) {
      if (Array.isArray(v)) choices[k] = v.filter((x): x is string => typeof x === 'string');
    }
  }
  const details = { ...EMPTY_DETAILS };
  if (o.details && typeof o.details === 'object') {
    for (const k of Object.keys(details) as (keyof CharacterDetails)[]) {
      const v = (o.details as unknown as Record<string, unknown>)[k];
      if (typeof v === 'string') details[k] = v;
    }
  }
  return {
    ...base,
    id: str(o.id) ?? base.id,
    createdAt: str(o.createdAt) ?? base.createdAt,
    updatedAt: str(o.updatedAt) ?? base.updatedAt,
    speciesId: str(o.speciesId),
    classId: str(o.classId),
    backgroundId: str(o.backgroundId),
    featId: str(o.featId),
    baseScores: scores,
    choices,
    details,
  };
}
