import speciesRaw from './raw/species.json';
import classRaw from './raw/class.json';
import backgroundRaw from './raw/background.json';
import featRaw from './raw/feat.json';
import powerRaw from './raw/power.json';
import maneuverRaw from './raw/maneuvers.json';
import fightingStyleRaw from './raw/fightingStyle.json';
import skillRaw from './raw/skills.json';
import {
  ABILITIES,
  type Ability,
  type RawBackground,
  type RawClass,
  type RawFeat,
  type RawFightingStyle,
  type RawManeuver,
  type RawPower,
  type RawSkill,
  type RawSpecies,
} from '../model/types';
import { SPECIES_MECHANICS, type SpeciesMechanics } from './overlay/species';
import { CLASS_MECHANICS, type ClassMechanics } from './overlay/classes';
import { BACKGROUND_MECHANICS, type BackgroundMechanics } from './overlay/backgrounds';

// ---------- Skills ----------
export const SKILLS = skillRaw as RawSkill[];
export const SKILL_NAMES = SKILLS.map((s) => s.name);
export const SKILL_ABILITY: Record<string, Ability> = Object.fromEntries(SKILLS.map((s) => [s.name, s.baseAttribute]));

// ---------- Species ----------
export interface Species {
  id: string;
  raw: RawSpecies;
  mechanics: SpeciesMechanics | null;
  enabled: boolean;
}
export const SPECIES: Species[] = (speciesRaw as RawSpecies[]).map((raw) => {
  const mechanics = SPECIES_MECHANICS[raw.name] ?? null;
  return { id: raw.name, raw, mechanics, enabled: mechanics !== null };
});

// ---------- Classes ----------
export interface CasterInfo {
  type: 'Force' | 'Tech';
  powersKnown: number;
  points: number;
  maxPowerLevel: number;
}
export interface ClassDef {
  id: string;
  raw: RawClass;
  mechanics: ClassMechanics;
  caster: CasterInfo | null;
  /** Level-1 class features (name + markdown body). */
  level1Features: { name: string; text: string }[];
}

function int(v: string | undefined): number {
  const n = parseInt((v ?? '').replace(/[^\d-]/g, ''), 10);
  return Number.isFinite(n) ? n : 0;
}

function casterInfo(raw: RawClass): CasterInfo | null {
  const l1 = raw.levelChanges['1'] ?? {};
  for (const type of ['Force', 'Tech'] as const) {
    const known = int(l1[`${type} Powers Known`]);
    if (known > 0) {
      return {
        type,
        powersKnown: known,
        points: int(l1[`${type} Points`]),
        maxPowerLevel: int(l1['Max Power Level']),
      };
    }
  }
  return null;
}

/** Splits classFeatureText into `### Heading` sections and keeps those available at 1st level. */
export function parseLevel1Features(raw: RawClass): { name: string; text: string }[] {
  const sections = raw.classFeatureText.split(/\r?\n(?=### )/);
  const out: { name: string; text: string }[] = [];
  for (const sec of sections) {
    const m = sec.match(/^### (.+?)\r?\n([\s\S]*)$/);
    if (!m) continue;
    const [, name, body] = m;
    const lvl = body.match(/^_\*\*[^*]+:\*\*\s*(.+?)_/m);
    if (!lvl || !/\b1st\b/.test(lvl[1])) continue;
    out.push({ name: name.trim(), text: body.replace(/^_\*\*[^*]+:\*\*.*_\s*\r?\n/m, '').trim() });
  }
  return out;
}

export const CLASSES: ClassDef[] = (classRaw as unknown as RawClass[]).map((raw) => ({
  id: raw.name,
  raw,
  mechanics: CLASS_MECHANICS[raw.name] ?? { tools: [], toolChoices: [] },
  caster: casterInfo(raw),
  level1Features: parseLevel1Features(raw),
}));

// ---------- Backgrounds ----------
export interface BackgroundDef {
  id: string;
  raw: RawBackground;
  skillChoice: { count: number; from: string[] } | null;
  fixedSkills: string[];
  mechanics: BackgroundMechanics | null;
  enabled: boolean;
}

const NUMBER_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4 };

/** Parses "Choose two from Deception, Insight, Persuasion, and Stealth". */
export function parseSkillChoice(text: string): { count: number; from: string[] } | null {
  const m = text.match(/choose\s+(\w+)\s+from\s+(.+)/i);
  if (!m) return null;
  const count = NUMBER_WORDS[m[1].toLowerCase()] ?? int(m[1]);
  const from = m[2]
    .replace(/\.$/, '')
    .split(/,\s*(?:and\s+|or\s+)?|\s+(?:and|or)\s+/)
    .map((s) => s.trim())
    .filter((s) => SKILL_NAMES.includes(s));
  return count > 0 && from.length >= count ? { count, from } : null;
}

export const BACKGROUNDS: BackgroundDef[] = (backgroundRaw as unknown as RawBackground[]).map((raw) => {
  const skillChoice = parseSkillChoice(raw.skillProficiencies ?? '');
  const fixedSkills = skillChoice
    ? []
    : (raw.skillProficiencies ?? '').split(/,\s*|\s+and\s+/).map((s) => s.trim()).filter((s) => SKILL_NAMES.includes(s));
  const mechanics = BACKGROUND_MECHANICS[raw.name] ?? null;
  return { id: raw.name, raw, skillChoice, fixedSkills, mechanics, enabled: mechanics !== null };
});

// ---------- Feats ----------
export interface FeatDef {
  id: string;
  raw: RawFeat;
  /** Abilities the +1 can go to; null = no ability increase. */
  asiOptions: Ability[] | null;
  /** Skill proficiency granted (expertise if already proficient). */
  skill: string | null;
}

function featAsi(raw: RawFeat): Ability[] | null {
  const a = raw.attributesIncreased ?? [];
  if (a.length === 0) return null;
  if (a.includes('Any')) return [...ABILITIES];
  const valid = a.filter((x): x is Ability => (ABILITIES as readonly string[]).includes(x));
  return valid.length ? valid : null;
}

function featSkill(raw: RawFeat): string | null {
  const m = raw.text.match(/You gain proficiency in the ([A-Z][A-Za-z ]+?) skill/);
  return m && SKILL_NAMES.includes(m[1]) ? m[1] : null;
}

export const FEATS: FeatDef[] = (featRaw as RawFeat[]).map((raw) => ({
  id: raw.name,
  raw,
  asiOptions: featAsi(raw),
  skill: featSkill(raw),
}));

// ---------- Powers / maneuvers / fighting styles ----------
export const POWERS = powerRaw as RawPower[];
export const MANEUVERS = maneuverRaw as RawManeuver[];
export const FIGHTING_STYLES = fightingStyleRaw as RawFightingStyle[];

// ---------- Lookups ----------
const byId = <T extends { id: string }>(list: T[]) => new Map(list.map((x) => [x.id, x]));
const speciesMap = byId(SPECIES);
const classMap = byId(CLASSES);
const backgroundMap = byId(BACKGROUNDS);
const featMap = byId(FEATS);
const powerMap = new Map(POWERS.map((p) => [p.name, p]));
const maneuverMap = new Map(MANEUVERS.map((m) => [m.name, m]));
const styleMap = new Map(FIGHTING_STYLES.map((m) => [m.name, m]));

export const getSpecies = (id: string | null) => (id ? speciesMap.get(id) ?? null : null);
export const getClass = (id: string | null) => (id ? classMap.get(id) ?? null : null);
export const getBackground = (id: string | null) => (id ? backgroundMap.get(id) ?? null : null);
export const getFeat = (id: string | null) => (id ? featMap.get(id) ?? null : null);
export const getPower = (id: string) => powerMap.get(id) ?? null;
export const getManeuver = (id: string) => maneuverMap.get(id) ?? null;
export const getFightingStyle = (id: string) => styleMap.get(id) ?? null;

/** Language names seen across species data, for autocomplete. */
export const KNOWN_LANGUAGES: string[] = Array.from(
  new Set(
    ['Galactic Basic', "Mando'a", 'Huttese', 'Binary', 'Ryl', 'Shyriiwook', "Twi'leki", 'Zabraki', 'Bocce', 'Durese', 'Rodese', 'Sith'].concat(
      SPECIES.map((s) => s.raw.language ?? '').flatMap((l) => l.split(/,\s*/)).filter(Boolean),
    ),
  ),
).sort();
