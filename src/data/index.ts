import speciesRaw from './raw/species.json';
import classRaw from './raw/class.json';
import backgroundRaw from './raw/background.json';
import featRaw from './raw/feat.json';
import powerRaw from './raw/power.json';
import maneuverRaw from './raw/maneuvers.json';
import fightingStyleRaw from './raw/fightingStyle.json';
import fightingMasteryRaw from './raw/fightingMastery.json';
import lightsaberFormRaw from './raw/lightsaberForm.json';
import archetypeRaw from './raw/archetype.json';
import skillRaw from './raw/skills.json';
import {
  ABILITIES,
  type Ability,
  type RawArchetype,
  type RawBackground,
  type RawClass,
  type RawFeat,
  type RawFightingMastery,
  type RawFightingStyle,
  type RawLightsaberForm,
  type RawManeuver,
  type RawPower,
  type RawSkill,
  type RawSpecies,
} from '../model/types';
import { SPECIES_MECHANICS, type SpeciesMechanics } from './overlay/species';
import { CLASS_MECHANICS, type ClassMechanics } from './overlay/classes';
import { BACKGROUND_MECHANICS, type BackgroundMechanics } from './overlay/backgrounds';
import { ARCHETYPE_MECHANICS, type ArchetypeMechanics } from './overlay/archetypes';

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

export interface ClassFeatureDef {
  name: string;
  /** Markdown body, without the level line. */
  text: string;
  /** Class levels at which the feature is gained or improves (first = when gained). */
  levels: number[];
}

export interface ClassDef {
  id: string;
  raw: RawClass;
  mechanics: ClassMechanics;
  /** Level-1 casting (null for classes that don't cast at level 1). */
  caster: CasterInfo | null;
  /** All leveled class features, in book order. */
  features: ClassFeatureDef[];
  /** Level-1 class features (name + markdown body). */
  level1Features: { name: string; text: string }[];
  /** Levels at which the class gains an Ability Score Improvement. */
  asiLevels: number[];
  /** The class's option list (Fighter Strategies, Operative Exploits, ...), if any. */
  options: ClassOptionDef[];
}

export interface ClassOptionDef {
  name: string;
  /** Markdown body, without the prerequisite line. */
  text: string;
  prerequisite: string | null;
  /** Minimum class level from the prerequisite (1 if none). */
  minLevel: number;
  /**
   * Other prerequisite parts. Those naming another option of the list are
   * enforced (see availableOptions); others (e.g. "Armor" on a modification)
   * are informational.
   */
  requires: string[];
}

function int(v: string | undefined): number {
  const n = parseInt((v ?? '').replace(/[^\d-]/g, ''), 10);
  return Number.isFinite(n) ? n : 0;
}

/** The class-table row for a level (empty object if missing). */
export function levelRow(raw: RawClass, level: number): Record<string, string> {
  return raw.levelChanges[String(level)] ?? {};
}

/** A numeric class-table column at a level; 0 when blank ("—"). */
export function levelColumn(raw: RawClass, level: number, column: string): number {
  return int(levelRow(raw, level)[column]);
}

/** Casting at a given class level, read from the class table. */
export function casterAt(raw: RawClass, level: number): CasterInfo | null {
  return casterFromRow(levelRow(raw, level));
}

function casterFromRow(row: Record<string, string>): CasterInfo | null {
  for (const type of ['Force', 'Tech'] as const) {
    const known = int(row[`${type} Powers Known`]);
    if (known > 0) {
      return {
        type,
        powersKnown: known,
        points: int(row[`${type} Points`]),
        maxPowerLevel: int(row['Max Power Level']),
      };
    }
  }
  return null;
}

/** "_**Fighter:** 3rd, 7th, and 10th level_" as the first line of a section body. */
const LEVEL_LINE = /^\s*_\*\*([^*]+):\*\*\s*(.+?)_[ \t]*\r?(?:\n|$)/;
const PREREQ_LINE = /^\s*_\*\*Prerequisite:\*\*\s*(.+?)_[ \t]*\r?(?:\n|$)/;

/**
 * Splits classFeatureText into `### Heading` sections and keeps those with a
 * level line ("_**Fighter:** 3rd, 7th, and 10th level_"). Sections without
 * one are the option lists at the end of the class description.
 */
export function parseFeatures(raw: RawClass): ClassFeatureDef[] {
  return parseFeatureSections(raw.classFeatureText);
}

/** Leveled `### Feature` sections of class or archetype text. */
export function parseFeatureSections(text: string): ClassFeatureDef[] {
  const sections = text.split(/\r?\n(?=### )/);
  const out: ClassFeatureDef[] = [];
  for (const sec of sections) {
    const m = sec.match(/^### (.+?)\r?\n([\s\S]*)$/);
    if (!m) continue;
    const [, name, body] = m;
    const lvl = body.match(LEVEL_LINE);
    if (!lvl || lvl[1].trim() === 'Prerequisite') continue;
    const levels = [...lvl[2].matchAll(/(\d+)(?:st|nd|rd|th)/g)].map((x) => Number(x[1]));
    if (!levels.length) continue;
    out.push({ name: name.trim(), text: body.replace(LEVEL_LINE, '').trim(), levels });
  }
  return out;
}

/** Level-1 class features (kept for the Class step). */
export function parseLevel1Features(raw: RawClass): { name: string; text: string }[] {
  return parseFeatures(raw)
    .filter((f) => f.levels.includes(1))
    .map(({ name, text }) => ({ name, text }));
}

/**
 * The option list for a class: the `### <heading>` section *without* a level
 * line, whose `####` subsections are the options.
 */
export function parseOptionList(raw: RawClass, heading: string): ClassOptionDef[] {
  return parseOptionSection(raw.classFeatureText, heading)?.options ?? [];
}

/**
 * A `### heading` section without a level line whose `####` subsections are
 * options. Without `heading`, the first such section that has options.
 */
export function parseOptionSection(text: string, heading?: string): { heading: string; options: ClassOptionDef[] } | null {
  for (const sec of text.split(/\r?\n(?=### )/)) {
    const m = sec.match(/^### (.+?)\r?\n([\s\S]*)$/);
    if (!m || LEVEL_LINE.test(m[2]) || (heading && m[1].trim() !== heading)) continue;
    const options = parseOptions(sec);
    if (options.length) return { heading: m[1].trim(), options };
  }
  return null;
}

function parseOptions(sec: string): ClassOptionDef[] {
  return Object.entries(subsections(sec)).map(([name, body]) => {
    const pre = body.match(PREREQ_LINE);
    const prerequisite = pre ? pre[1].trim() : null;
    const parts = (prerequisite ?? '').split(/,\s*/).filter(Boolean);
    const lvl = parts.map((p) => p.match(/^(\d+)(?:st|nd|rd|th) level$/i)).find(Boolean);
    return {
      name,
      text: pre ? body.replace(PREREQ_LINE, '').trim() : body,
      prerequisite,
      minLevel: lvl ? Number(lvl[1]) : 1,
      requires: parts.filter((p) => !/^\d+(?:st|nd|rd|th) level$/i.test(p)),
    };
  });
}

/** `***Name (Skill).*** text` paragraphs, e.g. the Operative's skill exploits. */
export function parseSkillExploits(text: string): { name: string; skill: string; text: string }[] {
  return [...text.matchAll(/\*\*\*(.+?) \((.+?)\)\.\*\*\*\s*([\s\S]*?)(?=\r?\n\s*\*\*\*|$)/g)].map(([, name, skill, body]) => ({
    name,
    skill,
    text: body.trim(),
  }));
}

/** `#### Heading` subsections of a markdown body, as name -> text. */
export function subsections(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of text.split(/\r?\n(?=#### )/)) {
    const m = part.match(/^#### (.+?)\r?\n([\s\S]*)$/);
    if (m) out[m[1].trim()] = m[2].trim();
  }
  return out;
}

export const CLASSES: ClassDef[] = (classRaw as unknown as RawClass[]).map((raw) => {
  const features = parseFeatures(raw);
  return {
    id: raw.name,
    raw,
    mechanics: CLASS_MECHANICS[raw.name] ?? { tools: [], toolChoices: [] },
    caster: casterAt(raw, 1),
    features,
    level1Features: features.filter((f) => f.levels.includes(1)).map(({ name, text }) => ({ name, text })),
    asiLevels: features.find((f) => f.name === 'Ability Score Improvement')?.levels ?? [],
    options: CLASS_MECHANICS[raw.name]?.optionList ? parseOptionList(raw, CLASS_MECHANICS[raw.name].optionList!.heading) : [],
  };
});

// ---------- Archetypes ----------
export interface ArchetypeDef {
  id: string;
  className: string;
  raw: RawArchetype;
  /** Flavor text before the first feature. */
  intro: string;
  features: ClassFeatureDef[];
  /** Options this archetype adds to the class option pool (Engineer modifications, Scholar discoveries). */
  optionHeading: string | null;
  options: ClassOptionDef[];
  /** Level -> columns from the archetype's own table (casting, or overrides like Maneuvers Known). */
  table: Record<number, Record<string, string>>;
  mechanics: ArchetypeMechanics;
}

/** The level at which every class chooses its archetype. */
export const ARCHETYPE_LEVEL = 3;

/** Parses a `##### heading` markdown table whose first column is the level. */
export function parseLevelTable(text: string, heading: string): Record<number, Record<string, string>> {
  const at = text.indexOf(`##### ${heading}`);
  if (at < 0) return {};
  const lines = text
    .slice(at)
    .split(/\r?\n/)
    .slice(1)
    .map((l) => l.trim());
  const start = lines.findIndex((l) => l.includes('|'));
  if (start < 0) return {};
  const table: string[] = [];
  for (const l of lines.slice(start)) {
    if (!l.includes('|')) break;
    table.push(l);
  }
  const cells = (l: string) => l.replace(/^\||\|$/g, '').split('|').map((x) => x.trim());
  const cols = cells(table[0]);
  // The header may or may not include a "Level" cell; rows always start with the level.
  if (/^level$/i.test(cols[0])) cols.shift();
  const rows = table.slice(1).filter((l) => !/^\|?\s*:?-/.test(l));
  const out: Record<number, Record<string, string>> = {};
  for (const r of rows) {
    const [lvl, ...vals] = cells(r);
    const n = int(lvl);
    if (n) out[n] = Object.fromEntries(cols.map((c, i) => [c, vals[i] ?? '']));
  }
  return out;
}

export const ARCHETYPES: ArchetypeDef[] = (archetypeRaw as unknown as RawArchetype[]).map((raw) => {
  const mechanics = ARCHETYPE_MECHANICS[raw.name] ?? { grants: [] };
  const table: Record<number, Record<string, string>> = {};
  for (const [lvl, cols] of Object.entries(raw.leveledTable ?? {})) {
    table[Number(lvl)] = Object.fromEntries(cols.map((x) => [x.key, x.value]));
  }
  if (mechanics.tableHeading) Object.assign(table, parseLevelTable(raw.text, mechanics.tableHeading));
  const list = parseOptionSection(raw.text);
  return {
    id: raw.name,
    className: raw.className,
    raw,
    intro: raw.text.split(/\r?\n(?=### )/)[0].trim(),
    features: parseFeatureSections(raw.text),
    optionHeading: list?.heading ?? null,
    options: list?.options ?? [],
    table,
    mechanics,
  };
});

export const archetypesFor = (classId: string | null) => ARCHETYPES.filter((a) => a.className === classId);

/** A class-table column at a level, with the archetype's own table taking precedence. */
export function columnAt(cls: ClassDef, arch: ArchetypeDef | null, level: number, column: string): string | undefined {
  return arch?.table[level]?.[column] ?? levelRow(cls.raw, level)[column];
}
export const columnNumber = (cls: ClassDef, arch: ArchetypeDef | null, level: number, column: string) =>
  int(columnAt(cls, arch, level, column));

/** Casting from the class table, or from a casting archetype's table. */
export function casterFor(cls: ClassDef, arch: ArchetypeDef | null, level: number): CasterInfo | null {
  return casterAt(cls.raw, level) ?? (arch?.table[level] ? casterFromRow(arch.table[level]) : null);
}

/**
 * The option pool for a class and archetype, with `requires` narrowed to
 * names of other options in the pool (the parts that are enforced).
 */
export function availableOptions(cls: ClassDef, arch: ArchetypeDef | null): ClassOptionDef[] {
  const all = [...cls.options, ...(arch?.options ?? [])];
  const names = new Set(all.map((o) => o.name));
  return all.map((o) => ({ ...o, requires: o.requires.filter((r) => names.has(r)) }));
}

/** Average hit points per level after 1st (half the hit die + 1). */
export const averageHp = (hitDie: number) => hitDie / 2 + 1;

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
  /** The feat says it can be taken more than once. */
  repeatable: boolean;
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
  repeatable: /more than once|multiple times/i.test(raw.text),
}));

// ---------- Powers / maneuvers / fighting styles ----------
export const POWERS = powerRaw as RawPower[];
export const MANEUVERS = maneuverRaw as RawManeuver[];
export const FIGHTING_STYLES = fightingStyleRaw as RawFightingStyle[];
export const FIGHTING_MASTERIES = fightingMasteryRaw as RawFightingMastery[];
export const LIGHTSABER_FORMS = lightsaberFormRaw as RawLightsaberForm[];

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
