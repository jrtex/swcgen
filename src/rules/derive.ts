import type { Character } from '../model/character';
import { ABILITIES, type Ability, type RawManeuver, type RawPower, type RawFightingStyle } from '../model/types';
import {
  SKILLS,
  getBackground,
  getClass,
  getFeat,
  getFightingStyle,
  getManeuver,
  getPower,
  getSpecies,
  type BackgroundDef,
  type ClassDef,
  type FeatDef,
  type Species,
} from '../data';
import { hiddenTraits } from '../data/overlay/species';
import { SLOT, baseSlots, picks, type ChoiceSlot } from './slots';

export const PROFICIENCY_BONUS = 2;
export const ABILITY_MAX = 20;

export const mod = (score: number) => Math.floor((score - 10) / 2);
export const fmtMod = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

export interface AbilityLine {
  base: number | null;
  bonus: number;
  total: number | null;
  mod: number;
}

export interface SkillLine {
  name: string;
  ability: Ability;
  proficient: boolean;
  expertise: boolean;
  bonus: number;
  sources: string[];
}

export interface Feature {
  source: string;
  name: string;
  text: string;
}

export interface Casting {
  type: 'Force' | 'Tech';
  points: number;
  pointsFormula: string;
  powersKnown: number;
  maxPowerLevel: number;
  /** Save DC / attack bonus keyed by casting ability label (e.g. "Light (WIS)"). */
  dcs: { label: string; dc: number; attack: number }[];
}

export interface SpeciesPower {
  power: RawPower;
  ability: Ability;
  usage: string;
  dc: number;
  attack: number;
}

export interface Derived {
  species: Species | null;
  cls: ClassDef | null;
  background: BackgroundDef | null;
  feat: FeatDef | null;
  slots: ChoiceSlot[];
  abilities: Record<Ability, AbilityLine>;
  /** True when every base score is entered. */
  abilitiesComplete: boolean;
  proficiencyBonus: number;
  saves: Record<Ability, { proficient: boolean; bonus: number }>;
  skills: SkillLine[];
  /** Skills granted from more than one source (5e: pick a replacement). */
  duplicateSkills: string[];
  hp: number | null;
  hitDie: number | null;
  ac: { value: number; label: string; alternatives: { value: number; label: string }[] };
  initiative: number;
  speed: number | null;
  climbSpeed: number | null;
  swimSpeed: number | null;
  darkvision: number | null;
  tremorsense: number | null;
  creatureType: 'humanoid' | 'droid';
  size: string | null;
  passivePerception: number;
  armor: string[];
  weapons: string[];
  tools: string[];
  languages: string[];
  casting: Casting | null;
  superiority: { dice: string; dcs: { label: string; dc: number }[] } | null;
  fightingStyle: RawFightingStyle | null;
  maneuvers: RawManeuver[];
  powers: RawPower[];
  /** Powers granted by species traits (don't count toward powers known). */
  speciesPowers: SpeciesPower[];
  features: Feature[];
}

function uniq(xs: string[]): string[] {
  const seen = new Set<string>();
  return xs.filter((x) => {
    const k = x.trim().toLowerCase();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function filled(c: Character, slotId: string): string[] {
  return picks(c, slotId).map((v) => v.trim()).filter(Boolean);
}

export function derive(c: Character): Derived {
  const species = getSpecies(c.speciesId);
  const sm = species?.mechanics ?? null;
  const cls = getClass(c.classId);
  const background = getBackground(c.backgroundId);
  const feat = getFeat(c.featId);
  const slots = baseSlots(c);

  // ---- Ability scores ----
  const bonus: Record<Ability, number> = Object.fromEntries(ABILITIES.map((a) => [a, 0])) as Record<Ability, number>;
  if (sm) {
    for (const [a, n] of Object.entries(sm.asiFixed)) bonus[a as Ability] += n ?? 0;
  }
  for (const s of slots) {
    if (s.kind !== 'ability' || !s.amount) continue;
    for (const v of picks(c, s.id)) {
      if ((ABILITIES as readonly string[]).includes(v) && s.options?.includes(v)) bonus[v as Ability] += s.amount;
    }
  }
  const abilities = Object.fromEntries(
    ABILITIES.map((a) => {
      const base = c.baseScores[a];
      // Feat increases cap at 20; species increases at level 1 never exceed it with valid base scores.
      const total = base === null ? null : Math.min(base + bonus[a], Math.max(ABILITY_MAX, base));
      return [a, { base, bonus: bonus[a], total, mod: total === null ? 0 : mod(total) }];
    }),
  ) as Record<Ability, AbilityLine>;
  const abilitiesComplete = ABILITIES.every((a) => c.baseScores[a] !== null);
  const m = (a: Ability) => abilities[a].mod;
  const pb = PROFICIENCY_BONUS;

  // ---- Saves ----
  const saveProfs = new Set(cls?.raw.savingThrows ?? []);
  const saves = Object.fromEntries(
    ABILITIES.map((a) => [a, { proficient: saveProfs.has(a), bonus: m(a) + (saveProfs.has(a) ? pb : 0) }]),
  ) as Derived['saves'];

  // ---- Skill proficiencies ----
  const skillSources = new Map<string, string[]>();
  const grant = (skill: string, source: string) => {
    skillSources.set(skill, [...(skillSources.get(skill) ?? []), source]);
  };
  sm?.skills.forEach((s) => grant(s, species!.id));
  background?.fixedSkills.forEach((s) => grant(s, background.id));
  for (const s of slots) {
    if (s.kind !== 'skill') continue;
    const src = s.step === 'species' ? species?.id : s.step === 'class' ? cls?.id : background?.id;
    for (const v of picks(c, s.id)) if (s.options?.includes(v)) grant(v, src ?? s.step);
  }
  const duplicateSkills = [...skillSources.entries()].filter(([, src]) => src.length > 1).map(([k]) => k);

  // Feat skill: proficiency, or expertise if already proficient.
  const expertise = new Set<string>();
  if (feat?.skill) {
    if (skillSources.has(feat.skill)) expertise.add(feat.skill);
    else grant(feat.skill, feat.id);
  }

  // ---- Tools / weapons / armor / languages ----
  const tools = uniq([
    ...(sm?.tools ?? []),
    ...(cls?.mechanics.tools ?? []),
    ...(background?.mechanics?.tools ?? []),
    ...slots.filter((s) => s.kind === 'tool').flatMap((s) => filled(c, s.id)),
  ]);
  const weapons = uniq([
    ...(cls?.raw.weaponProficiencies ?? []),
    ...(sm?.weapons ?? []),
    ...slots.filter((s) => s.kind === 'weapon').flatMap((s) => filled(c, s.id)),
  ]);
  const armor = uniq([...(cls?.raw.armorProficiencies ?? []), ...(sm?.armor ?? [])].filter((a) => a.toLowerCase() !== 'none'));
  const languages = uniq([
    ...(sm?.languages ?? []),
    ...(background?.mechanics?.languages ?? []),
    ...slots.filter((s) => s.kind === 'language').flatMap((s) => filled(c, s.id)),
  ]);

  // ---- Expertise (class) ----
  if (cls?.mechanics.expertise) {
    const options = [...[...skillSources.keys()].sort(), ...tools];
    slots.push({
      id: SLOT.expertise,
      step: 'class',
      kind: 'expertise',
      label: 'Expertise',
      count: cls.mechanics.expertise,
      options,
    });
    for (const v of picks(c, SLOT.expertise)) if (options.includes(v)) expertise.add(v);
  }

  const skills: SkillLine[] = SKILLS.map((s) => {
    const proficient = skillSources.has(s.name);
    const exp = proficient && expertise.has(s.name);
    return {
      name: s.name,
      ability: s.baseAttribute,
      proficient,
      expertise: exp,
      bonus: m(s.baseAttribute) + (exp ? pb * 2 : proficient ? pb : 0),
      sources: skillSources.get(s.name) ?? [],
    };
  });

  // ---- Combat numbers ----
  const hitDie = cls?.raw.hitDiceDieType ?? null;
  const hp =
    cls && abilitiesComplete ? cls.raw.hitPointsAtFirstLevelNumber + m('Constitution') + (sm?.hpPerLevel ?? 0) : null;

  const acOptions: { value: number; label: string }[] = [{ value: 10 + m('Dexterity'), label: 'Unarmored (10 + DEX)' }];
  if (sm?.naturalArmor) {
    acOptions.push({ value: sm.naturalArmor.base + m('Dexterity'), label: `${sm.naturalArmor.label} (${sm.naturalArmor.base} + DEX)` });
  }
  const ud = cls?.mechanics.unarmoredDefense;
  if (ud) {
    const best = ud.abilities.reduce((b, a) => (m(a) > m(b) ? a : b));
    acOptions.push({
      value: 10 + m('Dexterity') + m(best),
      label: `Unarmored Defense (10 + DEX + ${best.slice(0, 3).toUpperCase()})`,
    });
  }
  const sortedAc = [...acOptions].sort((a, b) => b.value - a.value);
  const ac = { ...sortedAc[0], alternatives: sortedAc.slice(1) };

  const perception = skills.find((s) => s.name === 'Perception');

  // ---- Casting ----
  let casting: Casting | null = null;
  if (cls?.caster) {
    const { type, points, powersKnown, maxPowerLevel } = cls.caster;
    if (type === 'Force') {
      const best = Math.max(m('Wisdom'), m('Charisma'));
      casting = {
        type,
        points: points + best,
        pointsFormula: `${points} + WIS or CHA mod`,
        powersKnown,
        maxPowerLevel,
        dcs: [
          { label: 'Light (WIS)', dc: 8 + pb + m('Wisdom'), attack: pb + m('Wisdom') },
          { label: 'Dark (CHA)', dc: 8 + pb + m('Charisma'), attack: pb + m('Charisma') },
          { label: 'Universal (best)', dc: 8 + pb + best, attack: pb + best },
        ],
      };
    } else {
      casting = {
        type,
        points: points + m('Intelligence'),
        pointsFormula: `${points} + INT mod`,
        powersKnown,
        maxPowerLevel,
        dcs: [{ label: 'Tech (INT)', dc: 8 + pb + m('Intelligence'), attack: pb + m('Intelligence') }],
      };
    }
  }

  let superiority: Derived['superiority'] = null;
  if (cls?.mechanics.maneuvers) {
    const l1 = cls.raw.levelChanges['1'] ?? {};
    const best = (as: Ability[]) => Math.max(...as.map(m));
    superiority = {
      dice: `${l1['Superiority Dice Quantity'] ?? '?'}${l1['Superiority Dice Size'] ?? ''}`,
      dcs: [
        { label: 'Physical (STR/DEX/CON)', dc: 8 + pb + best(['Strength', 'Dexterity', 'Constitution']) },
        { label: 'Mental (INT/WIS/CHA)', dc: 8 + pb + best(['Intelligence', 'Wisdom', 'Charisma']) },
        { label: 'General (any)', dc: 8 + pb + best([...ABILITIES]) },
      ],
    };
  }

  // ---- Chosen content ----
  const fightingStyle = getFightingStyle(picks(c, SLOT.fightingStyle)[0] ?? '') ;
  const maneuvers = picks(c, SLOT.maneuvers).map(getManeuver).filter((x): x is RawManeuver => !!x);
  const powers = picks(c, SLOT.powers)
    .map(getPower)
    .filter((x): x is RawPower => !!x)
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));

  const speciesPowers: SpeciesPower[] = (sm?.innatePowers ?? []).flatMap((ip) => {
    const power = getPower(ip.name);
    if (!power) return [];
    return [{ power, ability: ip.ability, usage: ip.usage, dc: 8 + pb + m(ip.ability), attack: pb + m(ip.ability) }];
  });

  // ---- Features ----
  const features: Feature[] = [];
  if (species && sm) {
    const hide = hiddenTraits(sm);
    for (const t of species.raw.traits) {
      if (!hide.includes(t.name)) features.push({ source: species.id, name: t.name, text: t.description });
    }
  }
  cls?.level1Features.forEach((f) => features.push({ source: cls.id, name: f.name, text: f.text }));
  if (background) {
    features.push({ source: background.id, name: background.raw.featureName, text: background.raw.featureText });
  }
  if (feat) features.push({ source: 'Feat', name: feat.id, text: feat.raw.text });
  if (fightingStyle) features.push({ source: 'Fighting Style', name: fightingStyle.name, text: fightingStyle.description });

  return {
    species,
    cls,
    background,
    feat,
    slots,
    abilities,
    abilitiesComplete,
    proficiencyBonus: pb,
    saves,
    skills,
    duplicateSkills,
    hp,
    hitDie,
    ac,
    initiative: m('Dexterity'),
    speed: sm?.speed ?? null,
    climbSpeed: sm?.climbSpeed ?? null,
    swimSpeed: sm?.swimSpeed ?? null,
    darkvision: sm?.darkvision ?? null,
    tremorsense: sm?.tremorsense ?? null,
    creatureType: sm?.creatureType ?? 'humanoid',
    size: sm?.size ?? null,
    passivePerception: 10 + (perception?.bonus ?? m('Wisdom')),
    armor,
    weapons,
    tools,
    languages,
    casting,
    superiority,
    fightingStyle,
    maneuvers,
    powers,
    speciesPowers,
    features,
  };
}
