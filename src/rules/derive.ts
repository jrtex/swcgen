import type { Character } from '../model/character';
import { ABILITIES, type Ability, type RawManeuver, type RawPower, type RawFightingStyle } from '../model/types';
import {
  LIGHTSABER_FORMS,
  SKILLS,
  averageHp,
  availableOptions,
  casterFor,
  columnAt,
  columnNumber,
  getBackground,
  getClass,
  getFeat,
  getFightingStyle,
  getManeuver,
  getPower,
  getSpecies,
  levelColumn,
  levelRow,
  type ArchetypeDef,
  type BackgroundDef,
  type ClassDef,
  type FeatDef,
  type Species,
} from '../data';
import { hiddenTraits } from '../data/overlay/species';
import { SLOT, archetypeOf, baseSlots, classOptionInstances, hpChoice, picks, proficiencyBonus, slugify, type ChoiceSlot } from './slots';
import { OPTION_MECHANICS, type OptionMechanics } from '../data/overlay/classOptions';

export const ABILITY_MAX = 20;

/** Class-table columns that aren't resources (shown elsewhere or not numbers). */
const NON_RESOURCE_COLUMNS = new Set([
  'Level',
  'Proficiency Bonus',
  'Features',
  // Shown in the casting and maneuver boxes instead.
  'Force Powers Known',
  'Force Points',
  'Tech Powers Known',
  'Tech Points',
  'Max Power Level',
  'Maneuvers Known',
  'Superiority Dice Quantity',
  'Superiority Dice Size',
]);

export const mod = (score: number) => Math.floor((score - 10) / 2);
export const fmtMod = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

export interface AbilityLine {
  base: number | null;
  bonus: number;
  total: number | null;
  mod: number;
  /** Maximum score (20, or higher after a capstone). */
  max: number;
  /** Points of increase lost to the maximum. */
  overflow: number;
}

export interface HpLevel {
  level: number;
  mode: 'average' | 'rolled';
  /** Hit-die result for this level (null = roll not entered yet). */
  die: number | null;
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
  level: number;
  species: Species | null;
  cls: ClassDef | null;
  archetype: ArchetypeDef | null;
  background: BackgroundDef | null;
  feat: FeatDef | null;
  /** All feats: the level-1 feat plus any taken at ASI levels. */
  feats: { feat: FeatDef; level: number }[];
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
  /** Per-level hit points after 1st. */
  hpLevels: HpLevel[];
  ac: { value: number; label: string; alternatives: { value: number; label: string }[] };
  initiative: number;
  speed: number | null;
  /** Speed bonus already included in `speed` (e.g. Unarmored Movement). */
  speedNote: string | null;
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
  /** Current row of the class table: resource columns only (e.g. Rages, Sneak Attack). */
  classResources: { label: string; value: string }[];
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
  const level = c.level;
  const grants = (cls?.mechanics.levels ?? []).filter((g) => g.level <= level);
  const archetype = archetypeOf(c);
  const archGrants = (archetype?.mechanics.grants ?? []).filter((g) => g.level <= level);
  const proficiencyGrants = archGrants.flatMap((g) => (g.kind === 'proficiencies' ? [g] : []));

  // Class options taken (Fighter Strategies, ...) and their static effects.
  const optionInstances = cls ? classOptionInstances(c, cls) : [];
  const optionMechs: OptionMechanics[] = optionInstances.map((o) => OPTION_MECHANICS[cls!.id]?.[o.name] ?? {});

  const feats: Derived['feats'] = feat ? [{ feat, level: 1 }] : [];
  for (const s of slots) {
    if (s.kind !== 'feat') continue;
    const f = getFeat(picks(c, s.id)[0] ?? null);
    if (f) feats.push({ feat: f, level: s.level ?? 1 });
  }

  // ---- Ability scores ----
  const bonus: Record<Ability, number> = Object.fromEntries(ABILITIES.map((a) => [a, 0])) as Record<Ability, number>;
  const max: Record<Ability, number> = Object.fromEntries(ABILITIES.map((a) => [a, ABILITY_MAX])) as Record<Ability, number>;
  if (sm) {
    for (const [a, n] of Object.entries(sm.asiFixed)) bonus[a as Ability] += n ?? 0;
  }
  for (const g of [...grants, ...archGrants]) {
    if (g.kind !== 'abilityIncrease') continue;
    for (const [a, n] of Object.entries(g.fixed)) {
      bonus[a as Ability] += n ?? 0;
      max[a as Ability] += n ?? 0;
    }
  }
  for (const s of slots) {
    if (s.kind !== 'ability' || !s.amount) continue;
    for (const v of picks(c, s.id)) {
      if ((ABILITIES as readonly string[]).includes(v) && s.options?.includes(v)) {
        bonus[v as Ability] += s.amount;
        if (s.raisesMax) max[v as Ability] += s.amount;
      }
    }
  }
  const abilities = Object.fromEntries(
    ABILITIES.map((a) => {
      const base = c.baseScores[a];
      // Increases can't take a score above its maximum (20 unless a capstone raised it).
      const cap = Math.max(max[a], base ?? 0);
      const raw = base === null ? null : base + bonus[a];
      const total = raw === null ? null : Math.min(raw, cap);
      const overflow = raw === null || total === null ? 0 : raw - total;
      return [a, { base, bonus: bonus[a], total, mod: total === null ? 0 : mod(total), max: max[a], overflow }];
    }),
  ) as Record<Ability, AbilityLine>;
  const abilitiesComplete = ABILITIES.every((a) => c.baseScores[a] !== null);
  const m = (a: Ability) => abilities[a].mod;
  const pb = proficiencyBonus(level);

  // ---- Saves ----
  const saveProfs = new Set<Ability>(cls?.raw.savingThrows ?? []);
  for (const g of grants) if (g.kind === 'saves') g.abilities.forEach((a) => saveProfs.add(a));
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
    const src = s.source ?? (s.step === 'species' ? species?.id : s.step === 'class' || s.step === 'levels' ? cls?.id : background?.id);
    for (const v of picks(c, s.id)) if (s.options?.includes(v)) grant(v, src ?? s.step);
  }
  const duplicateSkills = [...skillSources.entries()].filter(([, src]) => src.length > 1).map(([k]) => k);

  // Feat skill: proficiency, or expertise if already proficient.
  const expertise = new Set<string>();
  for (const { feat: f } of feats) {
    if (!f.skill) continue;
    if (skillSources.has(f.skill)) expertise.add(f.skill);
    else grant(f.skill, f.id);
  }

  // ---- Tools / weapons / armor / languages ----
  const tools = uniq([
    ...(sm?.tools ?? []),
    ...(cls?.mechanics.tools ?? []),
    ...(background?.mechanics?.tools ?? []),
    ...proficiencyGrants.flatMap((g) => g.tools ?? []),
    ...slots.filter((s) => s.kind === 'tool').flatMap((s) => filled(c, s.id)),
  ]);
  const weapons = uniq([
    ...(cls?.raw.weaponProficiencies ?? []),
    ...(sm?.weapons ?? []),
    ...optionMechs.flatMap((o) => o.weapons ?? []),
    ...proficiencyGrants.flatMap((g) => g.weapons ?? []),
    ...slots.filter((s) => s.kind === 'weapon').flatMap((s) => filled(c, s.id)),
  ]);
  let armorList = [...(cls?.raw.armorProficiencies ?? []), ...(sm?.armor ?? []), ...optionMechs.flatMap((o) => o.armor ?? [])].filter(
    (a) => a.toLowerCase() !== 'none',
  );
  for (const g of proficiencyGrants) {
    const has = (a: string) => armorList.some((x) => x.toLowerCase() === a.toLowerCase());
    // e.g. Crimson Armaments: light and medium armor, or heavy armor if you already have both.
    if (g.armorIfProficient && (g.armor ?? []).every(has)) armorList = [...armorList, ...g.armorIfProficient];
    else armorList = [...armorList, ...(g.armor ?? [])];
  }
  const armor = uniq(armorList);
  const languages = uniq([
    ...(sm?.languages ?? []),
    ...(background?.mechanics?.languages ?? []),
    ...slots.filter((s) => s.kind === 'language').flatMap((s) => filled(c, s.id)),
  ]);

  // ---- Expertise (class, level 1 and later) ----
  const expertiseOptions = [...[...skillSources.keys()].sort(), ...tools];
  const expertiseSlots: ChoiceSlot[] = [];
  if (cls?.mechanics.expertise) {
    expertiseSlots.push({
      id: SLOT.expertise,
      step: 'class',
      kind: 'expertise',
      label: 'Expertise',
      count: cls.mechanics.expertise,
      options: expertiseOptions,
      distinctGroup: 'expertise',
    });
  }
  for (const g of grants) {
    if (g.kind !== 'expertise') continue;
    expertiseSlots.push({
      id: SLOT.levelGrant(g.level, 'expertise'),
      step: 'levels',
      kind: 'expertise',
      label: 'Expertise',
      count: g.count,
      level: g.level,
      options: expertiseOptions,
      distinctGroup: 'expertise',
    });
  }
  for (const s of expertiseSlots) {
    slots.push(s);
    for (const v of picks(c, s.id)) if (expertiseOptions.includes(v)) expertise.add(v);
  }
  // Option sub-choices whose options depend on proficiencies.
  for (const s of slots) {
    if (s.proficiencyOptions) s.options = expertiseOptions;
    if (s.optionSkills) s.options = Object.keys(s.optionSkills).filter((o) => skillSources.has(s.optionSkills![o]));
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
  const hpLevels: HpLevel[] = [];
  for (let n = 2; n <= level && hitDie; n++) {
    const choice = hpChoice(c, n);
    const die =
      choice.mode === 'average'
        ? averageHp(hitDie)
        : choice.value !== null && Number.isInteger(choice.value) && choice.value >= 1 && choice.value <= hitDie
          ? choice.value
          : null;
    hpLevels.push({ level: n, mode: choice.mode, die });
  }
  const hp =
    cls && abilitiesComplete && hpLevels.every((l) => l.die !== null)
      ? cls.raw.hitPointsAtFirstLevelNumber +
        hpLevels.reduce((sum, l) => sum + (l.die ?? 0), 0) +
        (m('Constitution') + (sm?.hpPerLevel ?? 0)) * level
      : null;

  const acOptions: { value: number; label: string }[] = [{ value: 10 + m('Dexterity'), label: 'Unarmored (10 + DEX)' }];
  if (sm?.naturalArmor) {
    acOptions.push({ value: sm.naturalArmor.base + m('Dexterity'), label: `${sm.naturalArmor.label} (${sm.naturalArmor.base} + DEX)` });
  }
  for (const g of archGrants) {
    if (g.kind !== 'unarmoredDefense') continue;
    const best = g.abilities.reduce((b, a) => (m(a) > m(b) ? a : b));
    acOptions.push({ value: 10 + m('Dexterity') + m(best), label: `${g.feature} (10 + DEX + ${best.slice(0, 3).toUpperCase()})` });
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
  const caster = cls ? casterFor(cls, archetype, level) : null;
  if (caster) {
    const { type, points, powersKnown, maxPowerLevel } = caster;
    if (type === 'Force') {
      const best = Math.max(m('Wisdom'), m('Charisma'));
      // Consular Force Affinity (Bendu): add both modifiers to force points.
      const bendu = picks(c, SLOT.levelGrant(3, slugify('Force Affinity'))).includes('Bendu') && level >= 3;
      casting = {
        type,
        points: points + (bendu ? m('Wisdom') + m('Charisma') : best),
        pointsFormula: bendu ? `${points} + WIS mod + CHA mod (Bendu)` : `${points} + WIS or CHA mod`,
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
  if (cls && columnNumber(cls, archetype, level, 'Maneuvers Known') > 0) {
    const col = (k: string) => columnAt(cls, archetype, level, k);
    const best = (as: Ability[]) => Math.max(...as.map(m));
    superiority = {
      dice: `${col('Superiority Dice Quantity') ?? '?'}${col('Superiority Dice Size') ?? ''}`,
      dcs: [
        { label: 'Physical (STR/DEX/CON)', dc: 8 + pb + best(['Strength', 'Dexterity', 'Constitution']) },
        { label: 'Mental (INT/WIS/CHA)', dc: 8 + pb + best(['Intelligence', 'Wisdom', 'Charisma']) },
        { label: 'General (any)', dc: 8 + pb + best([...ABILITIES]) },
      ],
    };
  }

  // ---- Chosen content ----
  const styleSlot = slots.find((s) => s.kind === 'fightingStyle');
  const fightingStyle = styleSlot ? getFightingStyle(picks(c, styleSlot.id)[0] ?? '') : null;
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
  cls?.features
    .filter((f) => f.levels[0] <= level)
    .forEach((f) => features.push({ source: cls.id, name: f.name, text: f.text }));
  archetype?.features
    .filter((f) => f.levels[0] <= level)
    .forEach((f) => features.push({ source: archetype.id, name: f.name, text: f.text }));
  for (const g of archGrants) {
    if (g.kind !== 'lightsaberForm' || g.forms.length !== 1) continue;
    const form = LIGHTSABER_FORMS.find((f) => f.name === g.forms[0]);
    if (form) features.push({ source: 'Lightsaber form', name: form.name, text: form.description });
  }
  if (background) {
    features.push({ source: background.id, name: background.raw.featureName, text: background.raw.featureText });
  }
  for (const f of feats) {
    features.push({ source: f.level === 1 ? 'Feat' : `Feat (level ${f.level})`, name: f.feat.id, text: f.feat.raw.text });
  }
  // Class options, with a summary of the choices made for each.
  for (const inst of optionInstances) {
    const opt = availableOptions(cls!, archetype).find((o) => o.name === inst.name)!;
    const chosen = slots
      .filter((s) => s.parent === inst.key)
      .map((s) => {
        const vals = filled(c, s.id).map((v) => s.optionLabels?.[v] ?? v);
        return vals.length ? `**${s.label}:** ${vals.join(', ')}` : null;
      })
      .filter(Boolean);
    features.push({
      source: slots.find((s) => s.id === SLOT.classOptions)?.label ?? cls!.mechanics.optionList!.heading,
      name: inst.k > 0 ? `${inst.name} (${inst.k + 1})` : inst.name,
      text: [opt.text, ...chosen].join('\n\n'),
    });
  }
  for (const s of slots) {
    if (s.kind !== 'option') continue;
    for (const v of picks(c, s.id)) {
      if (s.options?.includes(v) && s.descriptions?.[v]) features.push({ source: s.label, name: v, text: s.descriptions[v] });
    }
  }
  for (const s of slots) {
    if (s.kind !== 'fightingStyle') continue;
    const style = getFightingStyle(picks(c, s.id)[0] ?? '');
    if (style) features.push({ source: 'Fighting Style', name: style.name, text: style.description });
  }

  // ---- Class resources and speed ----
  const row = cls ? levelRow(cls.raw, level) : {};
  const classResources = Object.entries(row)
    .filter(([k, v]) => !NON_RESOURCE_COLUMNS.has(k) && v && !/^[\s\u2014\ufffd-]*$/.test(v))
    .map(([label, value]) => ({ label, value }));
  const unarmoredMovement = cls ? levelColumn(cls.raw, level, 'Unarmored Movement') : 0;
  const optionSpeed = optionMechs.reduce((n, o) => n + (o.speed ?? 0), 0);
  const speed = sm?.speed != null ? sm.speed + unarmoredMovement + optionSpeed : null;
  const climbSpeed = optionMechs.some((o) => o.climbSpeed) ? speed : (sm?.climbSpeed ?? null);
  const swimSpeed = optionMechs.some((o) => o.swimSpeed) ? speed : (sm?.swimSpeed ?? null);
  const darkvision = optionMechs.some((o) => o.darkvision) ? (sm?.darkvision ? sm.darkvision + 30 : 60) : (sm?.darkvision ?? null);
  const speedNotes = [
    unarmoredMovement && `+${unarmoredMovement} ft. Unarmored Movement`,
    optionSpeed && `+${optionSpeed} ft. from ${cls!.mechanics.optionList!.heading.toLowerCase()}`,
  ].filter(Boolean);

  return {
    level,
    species,
    cls,
    archetype,
    background,
    feat,
    feats,
    slots,
    abilities,
    abilitiesComplete,
    proficiencyBonus: pb,
    saves,
    skills,
    duplicateSkills,
    hp,
    hitDie,
    hpLevels,
    ac,
    initiative: m('Dexterity'),
    speed,
    speedNote: speedNotes.length ? `incl. ${speedNotes.join(', ')}` : null,
    climbSpeed,
    swimSpeed,
    darkvision,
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
    classResources,
    speciesPowers,
    features,
  };
}
