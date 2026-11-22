import type { Character } from '../model/character';
import { ABILITIES } from '../model/types';
import {
  FEATS,
  FIGHTING_MASTERIES,
  FIGHTING_STYLES,
  LIGHTSABER_FORMS,
  MANEUVERS,
  POWERS,
  SKILL_NAMES,
  ARCHETYPE_LEVEL,
  archetypesFor,
  availableOptions,
  casterFor,
  columnNumber,
  getBackground,
  getClass,
  getFeat,
  getPower,
  getSpecies,
  parseSkillExploits,
  subsections,
  type ArchetypeDef,
  type ClassDef,
} from '../data';
import { OPTION_MECHANICS, devotedProgression, type OptionChoice } from '../data/overlay/classOptions';

export type StepId = 'species' | 'class' | 'abilities' | 'background' | 'feat' | 'levels' | 'powers' | 'details';

export const STEPS: { id: StepId; label: string }[] = [
  { id: 'species', label: 'Species' },
  { id: 'class', label: 'Class' },
  { id: 'abilities', label: 'Abilities' },
  { id: 'background', label: 'Background' },
  { id: 'feat', label: 'Feat' },
  { id: 'levels', label: 'Levels' },
  { id: 'powers', label: 'Powers' },
  { id: 'details', label: 'Details' },
];

export type SlotKind =
  | 'asiVariant'
  | 'ability'
  | 'skill'
  | 'tool'
  | 'weapon'
  | 'language'
  | 'fightingStyle'
  | 'maneuver'
  | 'expertise'
  | 'power'
  /** Ability Score Improvement: +2 to one, +1 to two, or a feat. */
  | 'asiChoice'
  | 'feat'
  /** A pick from a named list with descriptions (e.g. Force Affinity). */
  | 'option'
  /** A pick from a short list without descriptions (chips). */
  | 'pick'
  /** The class option pool (Fighter Strategies, Operative Exploits, ...). */
  | 'classOption';

export interface ChoiceSlot {
  id: string;
  step: StepId;
  kind: SlotKind;
  label: string;
  /** How many values must be picked. */
  count: number;
  /** Allowed values; undefined = free text. */
  options?: string[];
  /** Labels for options when they differ from the stored value. */
  optionLabels?: Record<string, string>;
  /** For ability slots: the increase each pick gives. */
  amount?: number;
  /** Values must be unique across all slots sharing this group. */
  distinctGroup?: string;
  /** Free-text suggestions (datalist). */
  suggestions?: string[];
  /** Markdown descriptions for options ('option' slots). */
  descriptions?: Record<string, string>;
  /** Class level that grants this slot (level-scoped slots only). */
  level?: number;
  /** For ability slots: the increase also raises the score's maximum (capstones). */
  raisesMax?: boolean;
  /** Values that may be picked more than once (repeatable class options). */
  repeatable?: string[];
  /** What grants this slot, for attributing proficiencies (defaults to the step's source). */
  source?: string;
  /** Class-option instance this sub-choice belongs to (e.g. "Learner's Exploit#2"). */
  parent?: string;
  /** Options are the character's skill/tool proficiencies (filled in by derive). */
  proficiencyOptions?: boolean;
  /** Option -> skill the character must be proficient in (filtered by derive). */
  optionSkills?: Record<string, string>;
}

export const ASI_MODES = { plus2: '+2 to one ability', plus1x2: '+1 to two abilities', feat: 'A feat' } as const;
export type AsiMode = keyof typeof ASI_MODES;

export const SLOT = {
  speciesAsiVariant: 'species.asi.variant',
  speciesAsi: (i: number) => `species.asi.${i}`,
  speciesSkill: (i: number) => `species.skill.${i}`,
  speciesTool: (i: number) => `species.tool.${i}`,
  speciesWeapon: (i: number) => `species.weapon.${i}`,
  speciesLanguages: 'species.languages',
  speciesLanguageChoice: (i: number) => `species.languageChoice.${i}`,
  classSkills: 'class.skills',
  classTool: (i: number) => `class.tool.${i}`,
  fightingStyle: 'class.fightingStyle',
  maneuvers: 'class.maneuvers',
  expertise: 'class.expertise',
  bgSkills: 'background.skills',
  bgTool: (i: number) => `background.tool.${i}`,
  bgLanguages: 'background.languages',
  featAbility: 'feat.ability',
  powers: 'powers',
  /** Level-scoped slots live under `class.level.<n>.` so changing class clears them. */
  level: (n: number) => `class.level.${n}.`,
  levelHp: (n: number) => `class.level.${n}.hp`,
  levelAsi: (n: number) => `class.level.${n}.asi`,
  levelAsiAbility: (n: number) => `class.level.${n}.asi.ability`,
  levelFeat: (n: number) => `class.level.${n}.asi.feat`,
  levelFeatAbility: (n: number) => `class.level.${n}.asi.feat.ability`,
  levelGrant: (n: number, key: string) => `class.level.${n}.${key}`,
  archetype: 'class.archetype',
  /** Archetype choices are nested under the archetype slot, so changing archetype clears them. */
  archetypeGrant: (key: string) => `class.archetype.${key}`,
  classOptions: 'class.options',
  /** Sub-choice `key` of the k-th instance of a class option. Not nested under classOptions, so editing the pool keeps them. */
  classOption: (name: string, k: number, key: string) => `class.option.${slugify(name)}.${k}.${key}`,
} as const;

/** Proficiency bonus by character level. */
export const proficiencyBonus = (level: number) => 2 + Math.floor((Math.max(1, level) - 1) / 4);

/** Hit points stored for a level after 1st: average (default) or a typed-in roll. */
export type HpChoice = { mode: 'average' } | { mode: 'rolled'; value: number | null };

export function hpChoice(c: Character, level: number): HpChoice {
  const [mode, value] = picks(c, SLOT.levelHp(level));
  if (mode !== 'rolled') return { mode: 'average' };
  const n = Number(value);
  return { mode: 'rolled', value: value !== undefined && value !== '' && Number.isFinite(n) ? n : null };
}

export function picks(c: Character, slotId: string): string[] {
  return c.choices[slotId] ?? [];
}

/** The character's archetype, once they've reached the archetype level and chosen one for their class. */
export function archetypeOf(c: Character): ArchetypeDef | null {
  if (c.level < ARCHETYPE_LEVEL) return null;
  return archetypesFor(c.classId).find((a) => a.id === picks(c, SLOT.archetype)[0]) ?? null;
}

/**
 * All choice slots for the character, *except* expertise, whose options
 * depend on the proficiencies these slots produce (see derive.ts).
 */
export function baseSlots(c: Character): ChoiceSlot[] {
  const slots: ChoiceSlot[] = [];
  const species = getSpecies(c.speciesId);
  const cls = getClass(c.classId);
  const bg = getBackground(c.backgroundId);
  const feat = getFeat(c.featId);

  // ---- Species ----
  const sm = species?.mechanics;
  if (sm) {
    const variants = sm.asiVariants;
    let variantIdx = 0;
    if (variants.length > 1) {
      slots.push({
        id: SLOT.speciesAsiVariant,
        step: 'species',
        kind: 'asiVariant',
        label: 'Ability score increase option',
        count: 1,
        options: variants.map((_, i) => String(i)),
        optionLabels: Object.fromEntries(variants.map((v, i) => [String(i), v.label])),
      });
      const chosen = picks(c, SLOT.speciesAsiVariant)[0];
      variantIdx = chosen !== undefined ? Number(chosen) : -1;
    }
    const variant = variants[variantIdx];
    if (variant) {
      const fixed = Object.keys(sm.asiFixed);
      variant.picks.forEach((p, i) => {
        slots.push({
          id: SLOT.speciesAsi(i),
          step: 'species',
          kind: 'ability',
          label: `+${p.amount} ability increase`,
          count: 1,
          amount: p.amount,
          options: p.from.filter((a) => !fixed.includes(a)),
          distinctGroup: 'species.asi',
        });
      });
    }
    sm.skillChoices.forEach((sc, i) =>
      slots.push({
        id: SLOT.speciesSkill(i),
        step: 'species',
        kind: 'skill',
        label: sc.label,
        count: sc.count,
        options: sc.from === 'any' ? SKILL_NAMES : sc.from,
        distinctGroup: 'skills',
      }),
    );
    sm.toolChoices.forEach((label, i) =>
      slots.push({ id: SLOT.speciesTool(i), step: 'species', kind: 'tool', label, count: 1 }),
    );
    sm.weaponChoices.forEach((label, i) =>
      slots.push({ id: SLOT.speciesWeapon(i), step: 'species', kind: 'weapon', label, count: 1 }),
    );
    sm.languageChoices.forEach((lc, i) =>
      slots.push({
        id: SLOT.speciesLanguageChoice(i),
        step: 'species',
        kind: 'language',
        label: lc.label,
        count: 1,
        options: lc.options,
        distinctGroup: 'languages',
      }),
    );
    if (sm.extraLanguages > 0) {
      slots.push({
        id: SLOT.speciesLanguages,
        step: 'species',
        kind: 'language',
        label: sm.extraLanguagesLabel ?? 'Extra language',
        count: sm.extraLanguages,
        distinctGroup: 'languages',
      });
    }
  }

  // ---- Class ----
  if (cls) {
    const list = cls.raw.skillChoicesList;
    slots.push({
      id: SLOT.classSkills,
      step: 'class',
      kind: 'skill',
      label: `${cls.id} skills`,
      count: cls.raw.numSkillChoices,
      options: list.includes('Any') ? SKILL_NAMES : list,
      distinctGroup: 'skills',
    });
    cls.mechanics.toolChoices.forEach((label, i) =>
      slots.push({ id: SLOT.classTool(i), step: 'class', kind: 'tool', label, count: 1 }),
    );
    if (cls.mechanics.fightingStyle) {
      slots.push({
        id: SLOT.fightingStyle,
        step: 'class',
        kind: 'fightingStyle',
        label: 'Fighting Style',
        count: 1,
        options: FIGHTING_STYLES.map((f) => f.name),
      });
    }
    const arch = archetypeOf(c);
    const optionSlots = classOptionSlots(c, cls);
    const extraManeuvers = classOptionInstances(c, cls).reduce(
      (n, { name }) => n + (OPTION_MECHANICS[cls.id]?.[name]?.extraManeuvers ?? 0),
      0,
    );
    const maneuversKnown = columnNumber(cls, arch, c.level, 'Maneuvers Known') + extraManeuvers;
    if (maneuversKnown > 0) {
      slots.push({
        id: SLOT.maneuvers,
        step: 'class',
        kind: 'maneuver',
        label: 'Maneuvers',
        count: maneuversKnown,
        options: MANEUVERS.map((m) => m.name),
      });
    }
    const caster = casterFor(cls, arch, c.level);
    if (caster) {
      const { type, powersKnown, maxPowerLevel } = caster;
      slots.push({
        id: SLOT.powers,
        step: 'powers',
        kind: 'power',
        label: `${type} powers`,
        count: powersKnown,
        options: POWERS.filter((p) => p.powerType === type && p.level <= maxPowerLevel).map((p) => p.name),
      });
    }
    slots.push(...levelSlots(c), ...archetypeSlots(c, cls), ...optionSlots);
  }

  // ---- Background ----
  if (bg?.mechanics) {
    if (bg.skillChoice) {
      slots.push({
        id: SLOT.bgSkills,
        step: 'background',
        kind: 'skill',
        label: `${bg.id} skills`,
        count: bg.skillChoice.count,
        options: bg.skillChoice.from,
        distinctGroup: 'skills',
      });
    }
    bg.mechanics.toolChoices.forEach((label, i) =>
      slots.push({ id: SLOT.bgTool(i), step: 'background', kind: 'tool', label, count: 1 }),
    );
    if (bg.mechanics.extraLanguages > 0) {
      slots.push({
        id: SLOT.bgLanguages,
        step: 'background',
        kind: 'language',
        label: 'Languages of your choice',
        count: bg.mechanics.extraLanguages,
        distinctGroup: 'languages',
      });
    }
  }

  // ---- Feat ----
  if (feat?.asiOptions) {
    slots.push({
      id: SLOT.featAbility,
      step: 'feat',
      kind: 'ability',
      label: `${feat.id}: +1 ability`,
      count: 1,
      amount: 1,
      options: feat.asiOptions.length ? feat.asiOptions : [...ABILITIES],
    });
  }

  return slots;
}

/**
 * Slots granted by class levels 1..c.level beyond the basics above: ASIs,
 * overlay grants (fighting style, feature options, capstone increases,
 * signature powers). Expertise grants are added in derive.ts, since their
 * options depend on proficiencies.
 */
function levelSlots(c: Character): ChoiceSlot[] {
  const cls = getClass(c.classId);
  if (!cls) return [];
  const slots: ChoiceSlot[] = [];
  const step = (level: number): StepId => (level === 1 ? 'class' : 'levels');

  for (let n = 2; n <= c.level; n++) {
    if (!cls.asiLevels.includes(n)) continue;
    slots.push({
      id: SLOT.levelAsi(n),
      step: 'levels',
      kind: 'asiChoice',
      label: 'Ability Score Improvement',
      count: 1,
      level: n,
      options: Object.keys(ASI_MODES),
      optionLabels: { ...ASI_MODES },
    });
    const mode = picks(c, SLOT.levelAsi(n))[0] as AsiMode | undefined;
    if (mode === 'plus2' || mode === 'plus1x2') {
      slots.push({
        id: SLOT.levelAsiAbility(n),
        step: 'levels',
        kind: 'ability',
        label: mode === 'plus2' ? '+2 to one ability' : '+1 to two abilities',
        count: mode === 'plus2' ? 1 : 2,
        amount: mode === 'plus2' ? 2 : 1,
        level: n,
        options: [...ABILITIES],
      });
    } else if (mode === 'feat') {
      slots.push({
        id: SLOT.levelFeat(n),
        step: 'levels',
        kind: 'feat',
        label: 'Feat',
        count: 1,
        level: n,
        options: FEATS.map((f) => f.id),
      });
      const feat = getFeat(picks(c, SLOT.levelFeat(n))[0] ?? null);
      if (feat?.asiOptions) {
        slots.push({
          id: SLOT.levelFeatAbility(n),
          step: 'levels',
          kind: 'ability',
          label: `${feat.id}: +1 ability`,
          count: 1,
          amount: 1,
          level: n,
          options: feat.asiOptions.length ? feat.asiOptions : [...ABILITIES],
        });
      }
    }
  }

  for (const g of cls.mechanics.levels ?? []) {
    if (g.level > c.level) continue;
    const n = g.level;
    switch (g.kind) {
      case 'fightingStyle':
        slots.push({
          id: SLOT.levelGrant(n, 'fightingStyle'),
          step: step(n),
          kind: 'fightingStyle',
          label: 'Fighting Style',
          count: 1,
          level: n,
          options: FIGHTING_STYLES.map((f) => f.name),
        });
        break;
      case 'featureOption': {
        const feature = cls.features.find((f) => f.name === g.feature);
        const descriptions = subsections(feature?.text ?? '');
        slots.push({
          id: SLOT.levelGrant(n, slugify(g.feature)),
          step: step(n),
          kind: 'option',
          label: g.feature,
          count: g.count,
          level: n,
          options: Object.keys(descriptions),
          descriptions,
        });
        break;
      }
      case 'abilityIncrease':
        if (g.choice) {
          slots.push({
            id: SLOT.levelGrant(n, `${slugify(g.feature)}.ability`),
            step: step(n),
            kind: 'ability',
            label: `${g.feature}: +${g.choice.amount} ability`,
            count: 1,
            amount: g.choice.amount,
            level: n,
            options: g.choice.from,
            raisesMax: true,
          });
        }
        break;
      case 'signaturePower': {
        const known = picks(c, SLOT.powers)
          .map(getPower)
          .filter((p) => p && p.level === g.powerLevel);
        slots.push({
          id: SLOT.levelGrant(n, `${slugify(g.feature)}.power`),
          step: step(n),
          kind: 'option',
          label: `${g.feature}: signature power (a level-${g.powerLevel} power you know)`,
          count: 1,
          level: n,
          options: known.map((p) => p!.name),
          descriptions: Object.fromEntries(known.map((p) => [p!.name, p!.description])),
        });
        break;
      }
      default:
        break;
    }
  }
  return slots;
}

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Taken class options (valid names only, up to the known count), with their instance index. */
export function classOptionInstances(c: Character, cls: ClassDef): { name: string; k: number; key: string }[] {
  const list = cls.mechanics.optionList;
  if (!list) return [];
  const count = columnNumber(cls, archetypeOf(c), c.level, list.column);
  const names = new Set(availableOptions(cls, archetypeOf(c)).map((o) => o.name));
  const seen = new Map<string, number>();
  return picks(c, SLOT.classOptions)
    .filter((n) => names.has(n))
    .slice(0, count)
    .map((name) => {
      const k = seen.get(name) ?? 0;
      seen.set(name, k + 1);
      return { name, k, key: `${name}#${k + 1}` };
    });
}

function classOptionSlots(c: Character, cls: ClassDef): ChoiceSlot[] {
  const list = cls.mechanics.optionList;
  if (!list) return [];
  const arch = archetypeOf(c);
  const count = columnNumber(cls, arch, c.level, list.column);
  const options = availableOptions(cls, arch);
  if (count <= 0 || !options.length) return [];
  const mech = OPTION_MECHANICS[cls.id] ?? {};
  const slots: ChoiceSlot[] = [
    {
      id: SLOT.classOptions,
      step: 'levels',
      kind: 'classOption',
      label: cls.options.length ? list.heading : (arch?.optionHeading ?? list.heading),
      count,
      options: options.map((o) => o.name),
      descriptions: Object.fromEntries(options.map((o) => [o.name, o.text])),
      repeatable: options.filter((o) => mech[o.name]?.repeatable || /multiple times|more than once/i.test(o.text)).map((o) => o.name),
    },
  ];
  for (const inst of classOptionInstances(c, cls)) {
    const opt = options.find((o) => o.name === inst.name)!;
    for (const choice of mech[inst.name]?.choices ?? []) {
      slots.push(
        ...choiceSlots(c, { parent: inst.key, source: inst.name, id: (key) => SLOT.classOption(inst.name, inst.k, key) }, opt.text, choice),
      );
    }
  }
  return slots;
}

/** Slots for the archetype pick and its grants (levels 3..c.level). */
function archetypeSlots(c: Character, cls: ClassDef): ChoiceSlot[] {
  if (c.level < ARCHETYPE_LEVEL) return [];
  const archetypes = archetypesFor(cls.id);
  const slots: ChoiceSlot[] = [
    {
      id: SLOT.archetype,
      step: 'levels',
      kind: 'option',
      label: `${cls.id} archetype`,
      count: 1,
      level: ARCHETYPE_LEVEL,
      options: archetypes.map((a) => a.id),
      descriptions: Object.fromEntries(archetypes.map((a) => [a.id, a.intro])),
    },
  ];
  const arch = archetypeOf(c);
  if (!arch) return slots;
  for (const g of arch.mechanics.grants) {
    if (g.level > c.level) continue;
    const n = g.level;
    const ctx = (key: string) => ({ level: n, source: arch.id, id: (k: string) => SLOT.archetypeGrant(`${key}.${k}`) });
    switch (g.kind) {
      case 'choice': {
        if (g.when && !picks(c, SLOT.archetypeGrant(g.when.key)).includes(g.when.value)) break;
        const feature = arch.features.find((f) => f.name === g.feature);
        slots.push(...choiceSlots(c, ctx(g.key), feature?.text ?? '', g.choice).map((s) => ({ ...s, label: `${g.feature}: ${s.label}` })));
        break;
      }
      case 'featureOption': {
        const feature = arch.features.find((f) => f.name === g.feature);
        const descriptions = subsections(feature?.text ?? '');
        slots.push({
          id: SLOT.archetypeGrant(slugify(g.feature)),
          step: 'levels',
          kind: 'option',
          label: g.feature,
          count: g.count,
          level: n,
          source: arch.id,
          options: Object.keys(descriptions),
          descriptions,
        });
        break;
      }
      case 'lightsaberForm':
        if (g.forms.length > 1) {
          const forms = LIGHTSABER_FORMS.filter((f) => g.forms.includes(f.name));
          slots.push({
            id: SLOT.archetypeGrant('form'),
            step: 'levels',
            kind: 'option',
            label: `${g.feature}: lightsaber form`,
            count: 1,
            level: n,
            source: arch.id,
            options: forms.map((f) => f.name),
            descriptions: Object.fromEntries(forms.map((f) => [f.name, f.description])),
          });
        }
        break;
      case 'abilityIncrease':
        if (g.choice) {
          slots.push({
            id: SLOT.archetypeGrant(`${slugify(g.feature)}.ability`),
            step: 'levels',
            kind: 'ability',
            label: `${g.feature}: +${g.choice.amount} ability`,
            count: 1,
            amount: g.choice.amount,
            level: n,
            options: g.choice.from,
            raisesMax: true,
          });
        }
        break;
      default:
        break;
    }
  }
  return slots;
}

interface ChoiceCtx {
  /** Slot id for a sub-key of this choice. */
  id: (key: string) => string;
  parent?: string;
  source?: string;
  level?: number;
}

/** Slots for one OptionChoice (used by class options and archetype features). */
function choiceSlots(c: Character, ctx: ChoiceCtx, text: string, choice: OptionChoice): ChoiceSlot[] {
  const base = { step: 'levels' as const, parent: ctx.parent, source: ctx.source, level: ctx.level };
  const id = ctx.id;
  switch (choice.kind) {
    case 'fightingStyle':
      return [{ ...base, id: id('style'), kind: 'fightingStyle', label: 'Fighting Style', count: 1, options: FIGHTING_STYLES.map((f) => f.name) }];
    case 'fightingMastery':
      return [
        {
          ...base,
          id: id('mastery'),
          kind: 'option',
          label: 'Fighting Mastery',
          count: 1,
          options: FIGHTING_MASTERIES.map((f) => f.name),
          descriptions: Object.fromEntries(FIGHTING_MASTERIES.map((f) => [f.name, f.text])),
        },
      ];
    case 'lightsaberForm': {
      const forms = LIGHTSABER_FORMS.filter((f) => !choice.from || choice.from.includes(f.name));
      return [
        {
          ...base,
          id: id('form'),
          kind: 'option',
          label: 'Lightsaber form',
          count: 1,
          options: forms.map((f) => f.name),
          descriptions: Object.fromEntries(forms.map((f) => [f.name, f.description])),
        },
      ];
    }
    case 'skill':
      return [
        {
          ...base,
          id: id('skill'),
          kind: 'skill',
          label: 'Skill proficiency',
          count: choice.count,
          options: choice.from ?? SKILL_NAMES,
          distinctGroup: 'skills',
        },
      ];
    case 'tool':
      return [{ ...base, id: id('tools'), kind: 'tool', label: choice.label, count: choice.count }];
    case 'skillAndToolOrTwoTools': {
      const modeId = id('mode');
      const out: ChoiceSlot[] = [
        {
          ...base,
          id: modeId,
          kind: 'pick',
          label: 'Proficiencies',
          count: 1,
          options: ['skillTool', 'twoTools'],
          optionLabels: { skillTool: 'A skill and a tool', twoTools: 'Two tools' },
        },
      ];
      const mode = picks(c, modeId)[0];
      if (mode === 'skillTool') {
        out.push(
          { ...base, id: `${modeId}.skill`, kind: 'skill', label: 'Skill proficiency', count: 1, options: SKILL_NAMES, distinctGroup: 'skills' },
          { ...base, id: `${modeId}.tool`, kind: 'tool', label: 'Tool proficiency', count: 1 },
        );
      } else if (mode === 'twoTools') {
        out.push({ ...base, id: `${modeId}.tool`, kind: 'tool', label: 'Tool proficiencies', count: 2 });
      }
      return out;
    }
    case 'language':
      return [{ ...base, id: id('languages'), kind: 'language', label: 'Languages', count: choice.count, distinctGroup: 'languages' }];
    case 'weapon':
      return [{ ...base, id: id('weapons'), kind: 'weapon', label: choice.label, count: choice.count }];
    case 'list':
      return [{ ...base, id: id('list'), kind: 'pick', label: choice.label, count: choice.count, options: choice.options }];
    case 'ability':
      return [{ ...base, id: id('ability'), kind: 'pick', label: choice.label, count: 1, options: choice.from }];
    case 'techPower': {
      const powers = POWERS.filter((p) => p.powerType === 'Tech' && p.level === choice.level);
      return [
        {
          ...base,
          id: id('power'),
          kind: 'option',
          label: `Level-${choice.level} tech power`,
          count: 1,
          options: powers.map((p) => p.name),
          descriptions: Object.fromEntries(powers.map((p) => [p.name, p.description])),
          distinctGroup: `power.${id('')}`,
        },
      ];
    }
    case 'skillExploit': {
      const exploits = parseSkillExploits(text);
      return [
        {
          ...base,
          id: id('exploit'),
          kind: 'option',
          label: 'Skill exploit (requires proficiency in its skill)',
          count: 1,
          options: exploits.map((e) => e.name),
          optionLabels: Object.fromEntries(exploits.map((e) => [e.name, `${e.name} (${e.skill})`])),
          descriptions: Object.fromEntries(exploits.map((e) => [e.name, e.text])),
          optionSkills: Object.fromEntries(exploits.map((e) => [e.name, e.skill])),
          distinctGroup: 'skillExploit',
        },
      ];
    }
    case 'knownManeuvers': {
      const known = picks(c, SLOT.maneuvers);
      return [
        {
          ...base,
          id: id('maneuvers'),
          kind: 'option',
          label: 'Maneuvers that count as general maneuvers',
          count: choice.base + choice.extraAt.filter((l) => l <= c.level).length,
          options: known,
          descriptions: Object.fromEntries(known.map((m) => [m, MANEUVERS.find((x) => x.name === m)?.description ?? ''])),
        },
      ];
    }
    case 'proficiency':
      return [{ ...base, id: id('proficiency'), kind: 'pick', label: choice.label, count: 1, options: [], proficiencyOptions: true }];
    case 'devotedPowers': {
      const { known, maxPowerLevel } = devotedProgression(c.level);
      const powers = POWERS.filter((p) => p.powerType === 'Force' && p.forceAlignment === 'Universal' && p.level <= maxPowerLevel);
      return [
        {
          ...base,
          id: id('powers'),
          kind: 'option',
          label: `Universal force powers (max level ${maxPowerLevel})`,
          count: known,
          options: powers.map((p) => p.name),
          descriptions: Object.fromEntries(powers.map((p) => [p.name, p.description])),
        },
      ];
    }
  }
}
