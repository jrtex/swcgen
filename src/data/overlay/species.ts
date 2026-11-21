import { ABILITIES, type Ability } from '../../model/types';

/** One way to distribute species ability increases (e.g. "+2/+1/+1"). */
export interface AsiVariant {
  label: string;
  /** Each entry is one pick of an ability that gets `amount`. All picks must be distinct. */
  picks: { amount: number; from: readonly Ability[] }[];
}

export interface SpeciesMechanics {
  /** Fixed ability increases. */
  asiFixed: Partial<Record<Ability, number>>;
  /** Choice-based increases. If more than one variant, the player picks a variant first. */
  asiVariants: AsiVariant[];
  size: 'Small' | 'Medium';
  speed: number;
  climbSpeed?: number;
  darkvision?: number;
  languages: string[];
  /** Number of extra languages of the player's choice. */
  extraLanguages: number;
  skills: string[];
  /** "Choose one of [...]" skill choices. `from: 'any'` means any skill. */
  skillChoices: { label: string; count: number; from: string[] | 'any' }[];
  tools: string[];
  /** Free-text tool choices (one entry per tool). */
  toolChoices: string[];
  weapons: string[];
  /** Free-text weapon choices. */
  weaponChoices: string[];
  /** Natural armor: AC = base + Dex mod (while unarmored). */
  naturalArmor?: { base: number; label: string };
  /** Extra hit points per level (e.g. Zabrak Toughness). */
  hpPerLevel?: number;
  /** Trait names to omit from the feature list because they are encoded above. */
  hiddenTraits?: string[];
}

const DEFAULT_HIDDEN = ['Ability Score Increase', 'Age', 'Alignment', 'Size', 'Speed', 'Languages'];

export const SPECIES_MECHANICS: Record<string, SpeciesMechanics> = {
  Human: {
    asiFixed: {},
    asiVariants: [
      {
        label: '+2 to one, +1 to two others',
        picks: [
          { amount: 2, from: ABILITIES },
          { amount: 1, from: ABILITIES },
          { amount: 1, from: ABILITIES },
        ],
      },
      {
        label: '+1 to four abilities',
        picks: [
          { amount: 1, from: ABILITIES },
          { amount: 1, from: ABILITIES },
          { amount: 1, from: ABILITIES },
          { amount: 1, from: ABILITIES },
        ],
      },
    ],
    size: 'Medium',
    speed: 30,
    languages: ['Galactic Basic'],
    extraLanguages: 1,
    skills: [],
    skillChoices: [{ label: 'Human Versatility: skill', count: 1, from: 'any' }],
    tools: [],
    toolChoices: ['Human Versatility: tool'],
    weapons: [],
    weaponChoices: ['Human Versatility: weapon'],
  },
  "Twi'lek": {
    asiFixed: { Charisma: 2, Dexterity: 1 },
    asiVariants: [],
    size: 'Medium',
    speed: 30,
    darkvision: 60,
    languages: ['Galactic Basic', "Twi'leki"],
    extraLanguages: 0,
    skills: ['Performance'],
    skillChoices: [{ label: 'Charismatic', count: 1, from: ['Deception', 'Persuasion'] }],
    tools: [],
    toolChoices: [],
    weapons: [],
    weaponChoices: [],
  },
  Wookiee: {
    asiFixed: { Strength: 2, Constitution: 1 },
    asiVariants: [],
    size: 'Medium',
    speed: 30,
    climbSpeed: 30,
    darkvision: 60,
    languages: ['Shyriiwook', 'Galactic Basic (understand only)'],
    extraLanguages: 0,
    skills: ['Intimidation'],
    skillChoices: [],
    tools: [],
    toolChoices: [],
    weapons: [],
    weaponChoices: [],
    naturalArmor: { base: 13, label: 'Hide' },
  },
  Zabrak: {
    asiFixed: { Constitution: 2 },
    asiVariants: [
      {
        label: '+1 Strength or Dexterity',
        picks: [{ amount: 1, from: ['Strength', 'Dexterity'] }],
      },
    ],
    size: 'Medium',
    speed: 30,
    languages: ['Galactic Basic', 'Zabraki'],
    extraLanguages: 0,
    skills: [],
    skillChoices: [{ label: 'Coercive', count: 1, from: ['Persuasion', 'Intimidation'] }],
    tools: [],
    toolChoices: ["Crafters: artisan's implements"],
    weapons: [],
    weaponChoices: [],
    hpPerLevel: 1,
  },
};

export function hiddenTraits(m: SpeciesMechanics): string[] {
  return [...DEFAULT_HIDDEN, ...(m.hiddenTraits ?? [])];
}
