import type { Ability } from '../../model/types';

/**
 * A mechanic gained at a class level that the API only provides as prose.
 * Each grant with a choice becomes a choice slot (see src/rules/slots.ts).
 */
export type LevelGrant =
  /** Gain expertise in `count` proficiencies (skills or tools). */
  | { level: number; kind: 'expertise'; count: number }
  /** Choose a fighting style. */
  | { level: number; kind: 'fightingStyle' }
  /** Choose `count` of the `####` options inside the named class feature. */
  | { level: number; kind: 'featureOption'; feature: string; count: number }
  /**
   * Ability increases that also raise the maximum for those scores by the same
   * amount (capstones). `fixed` always applies; `choice` is a pick of one ability.
   */
  | {
      level: number;
      kind: 'abilityIncrease';
      feature: string;
      fixed: Partial<Record<Ability, number>>;
      choice?: { from: Ability[]; amount: number };
    }
  /** Gain saving-throw proficiencies. */
  | { level: number; kind: 'saves'; abilities: Ability[] }
  /** Choose one known power of `powerLevel` as a signature power. */
  | { level: number; kind: 'signaturePower'; feature: string; powerLevel: number };

/** Class mechanics that the API only provides as prose. */
export interface ClassMechanics {
  tools: string[];
  /** Free-text tool choices. */
  toolChoices: string[];
  /** Unarmored Defense: AC = 10 + Dex + best of `abilities`. */
  unarmoredDefense?: { abilities: Ability[] };
  fightingStyle?: boolean;
  /** Number of proficiencies (skills or tools) to gain expertise in at level 1. */
  expertise?: number;
  /** Mechanics gained at specific class levels (including level-1 choices not covered above). */
  levels?: LevelGrant[];
  /**
   * The class's option list: the `### heading` section at the end of the class
   * text, and the class-table column giving how many are known.
   */
  optionList?: { heading: string; column: string };
}

const STR_OR_DEX: Ability[] = ['Strength', 'Dexterity'];
const WIS_OR_CHA: Ability[] = ['Wisdom', 'Charisma'];

export const CLASS_MECHANICS: Record<string, ClassMechanics> = {
  Berserker: {
    optionList: { heading: 'Berserker Instincts', column: 'Berserker Instincts' },
    tools: [],
    toolChoices: [],
    unarmoredDefense: { abilities: ['Constitution'] },
    levels: [
      {
        level: 20,
        kind: 'abilityIncrease',
        feature: 'Primal Champion',
        fixed: { Constitution: 2 },
        choice: { from: STR_OR_DEX, amount: 2 },
      },
    ],
  },
  Consular: {
    optionList: { heading: 'Force-Empowered Castings', column: 'Force-Empowered Casting Options' },
    tools: [],
    toolChoices: [],
    levels: [
      { level: 3, kind: 'featureOption', feature: 'Force Affinity', count: 1 },
      {
        level: 20,
        kind: 'abilityIncrease',
        feature: 'One with the Force',
        fixed: {},
        choice: { from: WIS_OR_CHA, amount: 4 },
      },
      { level: 20, kind: 'signaturePower', feature: 'One with the Force', powerLevel: 3 },
    ],
  },
  Engineer: {
    // The Engineer has no class option list; its archetypes' modifications fill this pool.
    optionList: { heading: 'Modifications', column: 'Modification Slots' },
    tools: ["Tinker's implements"],
    toolChoices: ['Engineer: tool of your choice'],
    levels: [
      {
        level: 20,
        kind: 'abilityIncrease',
        feature: 'Tech Mastery',
        fixed: { Constitution: 2, Intelligence: 2 },
      },
    ],
  },
  Fighter: {
    optionList: { heading: 'Fighter Strategies', column: 'Strategies Known' },
    tools: [],
    toolChoices: [],
    fightingStyle: true,
    levels: [
      {
        level: 20,
        kind: 'abilityIncrease',
        feature: 'Master of Combat',
        fixed: { Constitution: 2 },
        choice: { from: STR_OR_DEX, amount: 2 },
      },
    ],
  },
  Guardian: {
    optionList: { heading: 'Guardian Auras', column: 'Auras Known' },
    tools: [],
    toolChoices: [],
    levels: [
      { level: 1, kind: 'featureOption', feature: 'Channel the Force', count: 1 },
      { level: 2, kind: 'fightingStyle' },
    ],
  },
  Monk: {
    optionList: { heading: 'Monastic Vows', column: 'Monastic Vows' },
    tools: [],
    toolChoices: [],
    unarmoredDefense: { abilities: ['Wisdom', 'Charisma'] },
    levels: [
      { level: 14, kind: 'saves', abilities: ['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma'] },
      {
        level: 20,
        kind: 'abilityIncrease',
        feature: 'Perfect Self',
        fixed: { Dexterity: 2 },
        choice: { from: WIS_OR_CHA, amount: 2 },
      },
    ],
  },
  Operative: {
    optionList: { heading: 'Operative Exploits', column: 'Operative Exploits' },
    tools: [],
    toolChoices: ["Operative: specialist's kit"],
    expertise: 2,
    levels: [
      { level: 6, kind: 'expertise', count: 2 },
      { level: 15, kind: 'saves', abilities: ['Wisdom'] },
    ],
  },
  Scholar: {
    optionList: { heading: 'Discoveries', column: 'Discoveries' },
    tools: [],
    toolChoices: ['Scholar: tool of your choice'],
    levels: [
      { level: 3, kind: 'expertise', count: 2 },
      { level: 10, kind: 'expertise', count: 2 },
      { level: 20, kind: 'abilityIncrease', feature: 'Knowledge Unbound', fixed: { Intelligence: 4 } },
    ],
  },
  Scout: {
    optionList: { heading: 'Scout Routines', column: 'Routines Known' },
    tools: [],
    toolChoices: [],
    levels: [
      { level: 2, kind: 'fightingStyle' },
      { level: 6, kind: 'expertise', count: 2 },
      { level: 14, kind: 'expertise', count: 2 },
      {
        level: 20,
        kind: 'abilityIncrease',
        feature: 'Foe Slayer',
        fixed: { Intelligence: 2 },
        choice: { from: STR_OR_DEX, amount: 2 },
      },
    ],
  },
  Sentinel: {
    optionList: { heading: 'Sentinel Ideals', column: 'Ideals Known' },
    tools: [],
    toolChoices: [],
    levels: [
      {
        level: 20,
        kind: 'abilityIncrease',
        feature: 'Center of the Force',
        fixed: { Dexterity: 2 },
        choice: { from: WIS_OR_CHA, amount: 2 },
      },
    ],
  },
};
