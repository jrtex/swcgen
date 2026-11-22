import type { Ability } from '../../model/types';

/**
 * A choice made when taking a class option (e.g. the fighting style for
 * Style Strategist). Each becomes a choice slot per instance of the option.
 */
export type OptionChoice =
  | { kind: 'fightingStyle' }
  | { kind: 'fightingMastery' }
  /** A lightsaber form (from `from`, or any form). */
  | { kind: 'lightsaberForm'; from?: string[] }
  /** Proficiency in `count` skills of your choice (from `from`, or any skill). */
  | { kind: 'skill'; count: number; from?: string[] }
  /** Tool proficiencies (free text). */
  | { kind: 'tool'; count: number; label: string }
  /** "A skill and a tool, or two tools." */
  | { kind: 'skillAndToolOrTwoTools' }
  | { kind: 'language'; count: number }
  | { kind: 'weapon'; count: number; label: string }
  /** A pick from a fixed list (no mechanical effect beyond the record). */
  | { kind: 'list'; label: string; count: number; options: string[] }
  /** Abilities used as a substitute (record only). */
  | { kind: 'ability'; label: string; from: Ability[] }
  /** A tech power of a given level, different for each instance. */
  | { kind: 'techPower'; level: number }
  /** One of the skill exploits in the option text; requires proficiency in its skill. */
  | { kind: 'skillExploit' }
  /** Maneuvers you know: 2, plus one at each of `extraAt` levels. */
  | { kind: 'knownManeuvers'; base: number; extraAt: number[] }
  /** One of your skill or tool proficiencies. */
  | { kind: 'proficiency'; label: string }
  /** Monk Vow of the Devoted: universal force powers, count and max level by monk level. */
  | { kind: 'devotedPowers' };

export interface OptionMechanics {
  /** The option says it can be taken more than once. */
  repeatable?: boolean;
  choices?: OptionChoice[];
  armor?: string[];
  weapons?: string[];
  /** Walking speed increase. */
  speed?: number;
  /** Climb/swim speed equal to walking speed. */
  climbSpeed?: boolean;
  swimSpeed?: boolean;
  /** Darkvision 60 ft., or +30 ft. if you already have it. */
  darkvision?: boolean;
  /** Extra maneuvers known. */
  extraManeuvers?: number;
}

export const DAMAGE_TYPES = [
  'Acid',
  'Cold',
  'Energy',
  'Fire',
  'Force',
  'Ion',
  'Kinetic',
  'Lightning',
  'Necrotic',
  'Poison',
  'Psychic',
  'Sonic',
];

const MEDIUM_ARMOR = ['Medium armor'];

/** Option mechanics by class, then option name. Options not listed have no extra choices or effects. */
export const OPTION_MECHANICS: Record<string, Record<string, OptionMechanics>> = {
  Berserker: {
    "Dewback's Instinct": {
      choices: [{ kind: 'list', label: 'Damage resistances while raging', count: 3, options: DAMAGE_TYPES }],
    },
    "Fighter's Instinct": { choices: [{ kind: 'fightingStyle' }] },
    "Katarn's Instinct": { climbSpeed: true },
    "Predator's Instinct": { speed: 10 },
  },
  Fighter: {
    'Cunning Strategist': {
      choices: [
        {
          kind: 'list',
          label: 'Bonus-action options',
          count: 2,
          options: [
            'Applying poison',
            'Dash',
            'Disengage',
            'Guard',
            'Help',
            'Hide',
            'Search',
            'Throwing grenades and setting mines',
            'Mounted beast melee attack',
            'Vehicle action while mounted',
          ],
        },
      ],
    },
    'Mastery Strategist': { choices: [{ kind: 'fightingMastery' }] },
    'Lightweapon Strategist': { weapons: ['All lightweapons'], choices: [{ kind: 'lightsaberForm' }] },
    'Maneuver Strategist': { extraManeuvers: 2 },
    'Skilled Strategist': { choices: [{ kind: 'skillAndToolOrTwoTools' }] },
    'Style Strategist': { choices: [{ kind: 'fightingStyle' }] },
  },
  Monk: {
    'Vow of the Devoted': { choices: [{ kind: 'devotedPowers' }] },
    'Vow of the Fighter': { choices: [{ kind: 'fightingStyle' }] },
    'Vow of the Focused': {
      choices: [{ kind: 'ability', label: 'Substitute for Wisdom or Charisma', from: ['Strength', 'Constitution', 'Intelligence'] }],
    },
    'Vow of the Open Mind': { choices: [{ kind: 'skill', count: 1 }] },
    'Vow of the Sentry': { armor: ['Light armor', 'Medium armor'] },
  },
  Operative: {
    "Commander's Exploit": { armor: MEDIUM_ARMOR },
    "Fighter's Exploit": { choices: [{ kind: 'fightingStyle' }] },
    "Learner's Exploit": { repeatable: true, choices: [{ kind: 'skillAndToolOrTwoTools' }] },
    "Skill's Exploit": { repeatable: true, choices: [{ kind: 'skillExploit' }] },
    "Technologist's Exploit": { repeatable: true, choices: [{ kind: 'techPower', level: 1 }] },
    "Weaponmaster's Exploit": {
      repeatable: true,
      choices: [{ kind: 'weapon', count: 3, label: 'Blasters or vibroweapons without heavy or strength' }],
    },
  },
  Scholar: {
    Ambassador: { repeatable: true, choices: [{ kind: 'language', count: 3 }] },
    'Lifelong Learning': { repeatable: true, choices: [{ kind: 'skillAndToolOrTwoTools' }] },
    'Malleable Maneuvering': { extraManeuvers: 2 },
    'Moderately Armored': { armor: MEDIUM_ARMOR },
    "Rancor's Discipline": {
      choices: [{ kind: 'ability', label: 'Substitute for Intelligence', from: ['Wisdom', 'Charisma'] }],
    },
    'Tech Amateur': { repeatable: true, choices: [{ kind: 'techPower', level: 1 }] },
    'Versatile Maneuvers': { choices: [{ kind: 'knownManeuvers', base: 2, extraAt: [5, 9, 13, 17] }] },
  },
  Sentinel: {
    'Ideal of the Agile': { climbSpeed: true, swimSpeed: true },
    'Ideal of the Artisan': { choices: [{ kind: 'proficiency', label: 'Skill or tool' }] },
    'Ideal of the Fighter': { choices: [{ kind: 'fightingStyle' }] },
    'Ideal of the Hunter': { darkvision: true },
    'Ideal of the Titan': { armor: MEDIUM_ARMOR },
  },
};

/** Vow of the Devoted: powers known and max power level at a monk level. */
export function devotedProgression(level: number): { known: number; maxPowerLevel: number } {
  const known = 2 + [3, 5, 7, 9, 11, 13, 15, 17].filter((l) => l <= level).length;
  const maxPowerLevel = level >= 17 ? 4 : level >= 13 ? 3 : level >= 7 ? 2 : 1;
  return { known, maxPowerLevel };
}
