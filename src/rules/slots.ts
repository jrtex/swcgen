import type { Character } from '../model/character';
import { ABILITIES } from '../model/types';
import {
  FIGHTING_STYLES,
  MANEUVERS,
  POWERS,
  SKILL_NAMES,
  getBackground,
  getClass,
  getFeat,
  getSpecies,
} from '../data';

export type StepId = 'species' | 'class' | 'abilities' | 'background' | 'feat' | 'powers' | 'details';

export const STEPS: { id: StepId; label: string }[] = [
  { id: 'species', label: 'Species' },
  { id: 'class', label: 'Class' },
  { id: 'abilities', label: 'Abilities' },
  { id: 'background', label: 'Background' },
  { id: 'feat', label: 'Feat' },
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
  | 'power';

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
}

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
} as const;

export function picks(c: Character, slotId: string): string[] {
  return c.choices[slotId] ?? [];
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
    if (cls.mechanics.maneuvers) {
      slots.push({
        id: SLOT.maneuvers,
        step: 'class',
        kind: 'maneuver',
        label: 'Maneuvers',
        count: cls.mechanics.maneuvers,
        options: MANEUVERS.map((m) => m.name),
      });
    }
    if (cls.caster) {
      const { type, powersKnown, maxPowerLevel } = cls.caster;
      slots.push({
        id: SLOT.powers,
        step: 'powers',
        kind: 'power',
        label: `${type} powers`,
        count: powersKnown,
        options: POWERS.filter((p) => p.powerType === type && p.level <= maxPowerLevel).map((p) => p.name),
      });
    }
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
