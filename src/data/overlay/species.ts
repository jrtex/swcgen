import skillRaw from '../raw/skills.json';
import { ABILITIES, type Ability, type RawSkill } from '../../model/types';

/** One way to distribute species ability increases (e.g. "+2/+1/+1"). */
export interface AsiVariant {
  label: string;
  /** Each entry is one pick of an ability that gets `amount`. All picks must be distinct. */
  picks: { amount: number; from: readonly Ability[] }[];
}

export type CasterType = 'Force' | 'Tech';

export interface InnatePower {
  /** Power name as in power.json. */
  name: string;
  ability: Ability;
  usage: string;
}

export interface SpeciesMechanics {
  /** Fixed ability increases. */
  asiFixed: Partial<Record<Ability, number>>;
  /** Choice-based increases. If more than one variant, the player picks a variant first. */
  asiVariants: AsiVariant[];
  size: 'Small' | 'Medium';
  speed: number;
  climbSpeed?: number;
  swimSpeed?: number;
  darkvision?: number;
  tremorsense?: number;
  creatureType: 'humanoid' | 'droid';
  languages: string[];
  /** Number of extra free-choice languages. */
  extraLanguages: number;
  /** Label for the extra-language slot (e.g. "understand only"). */
  extraLanguagesLabel?: string;
  /** Pick-one-of language choices (e.g. Chiss: Minnisiat or Sy Bisti). */
  languageChoices: { label: string; options: string[] }[];
  skills: string[];
  /** "Choose N of [...]" skill choices. `from: 'any'` means any skill. */
  skillChoices: { label: string; count: number; from: string[] | 'any' }[];
  tools: string[];
  /** Free-text tool choices (one entry per tool). */
  toolChoices: string[];
  armor: string[];
  weapons: string[];
  /** Free-text weapon choices (one entry per weapon). */
  weaponChoices: string[];
  /** Natural armor: AC = base + Dex mod (while unarmored). */
  naturalArmor?: { base: number; label: string };
  /** Extra hit points per level (e.g. Zabrak Toughness). */
  hpPerLevel?: number;
  /** Class casting types this species may not take (hard-blocked in the UI). */
  forbiddenCasters: CasterType[];
  /** Powers granted at level 1 (do not count toward powers known). */
  innatePowers: InnatePower[];
  /** Trait names to omit from the feature list because they are encoded above. */
  hiddenTraits?: string[];
}

const DEFAULT_HIDDEN = ['Ability Score Increase', 'Age', 'Alignment', 'Size', 'Speed', 'Languages'];

type Required = Pick<SpeciesMechanics, 'asiFixed' | 'size' | 'speed' | 'languages'>;

/** Fills in empty defaults so each entry lists only what the species actually has. */
function define(m: Required & Partial<SpeciesMechanics>): SpeciesMechanics {
  return {
    asiVariants: [],
    creatureType: 'humanoid',
    extraLanguages: 0,
    languageChoices: [],
    skills: [],
    skillChoices: [],
    tools: [],
    toolChoices: [],
    armor: [],
    weapons: [],
    weaponChoices: [],
    forbiddenCasters: [],
    innatePowers: [],
    ...m,
  };
}

/** "+1 to X or Y" choice. */
const plusOne = (...from: Ability[]): AsiVariant[] => [
  { label: `+1 ${from.join(' or ')}`, picks: [{ amount: 1, from }] },
];

const MENTAL_SKILLS = (skillRaw as RawSkill[])
  .filter((s) => ['Intelligence', 'Wisdom', 'Charisma'].includes(s.baseAttribute))
  .map((s) => s.name);

const LIGHT_MEDIUM = ['Light armor', 'Medium armor'];
const INSTRUMENT = 'Musical instrument';
const BASIC_UNDERSTAND = 'Galactic Basic (understand only)';
const BINARY_UNDERSTAND = 'Binary (understand only)';

/** Shared droid traits: no forcecasting, creature type droid. */
const droid = (m: Required & Partial<SpeciesMechanics>) =>
  define({ creatureType: 'droid', forbiddenCasters: ['Force'], ...m });

export const SPECIES_MECHANICS: Record<string, SpeciesMechanics> = {
  Bith: define({
    asiFixed: { Intelligence: 2, Dexterity: 1 },
    size: 'Medium',
    speed: 30,
    languages: ['Galactic Basic', 'Bith'],
    extraLanguages: 1,
    toolChoices: [`Musician: ${INSTRUMENT}`],
  }),
  Bothan: define({
    asiFixed: { Intelligence: 2, Dexterity: 1 },
    size: 'Medium',
    speed: 30,
    languages: ['Galactic Basic', 'Bothese'],
    skills: ['Insight', 'Deception'],
  }),
  Cathar: define({
    asiFixed: { Dexterity: 2, Charisma: 1 },
    size: 'Medium',
    speed: 30,
    climbSpeed: 30,
    darkvision: 60,
    languages: ['Galactic Basic', 'Catharese'],
    skills: ['Stealth'],
  }),
  Cerean: define({
    asiFixed: { Intelligence: 2, Wisdom: 1 },
    size: 'Medium',
    speed: 30,
    languages: ['Galactic Basic', 'Cerean'],
    skillChoices: [{ label: 'Natural Instinct', count: 1, from: ['Nature', 'Perception'] }],
  }),
  Chiss: define({
    asiFixed: { Intelligence: 2, Charisma: 1 },
    size: 'Medium',
    speed: 30,
    darkvision: 120,
    languages: ['Galactic Basic', 'Cheunh'],
    languageChoices: [{ label: 'Minnisiat or Sy Bisti', options: ['Minnisiat', 'Sy Bisti'] }],
    skills: ['Insight'],
    armor: LIGHT_MEDIUM,
    weapons: ['Heavy pistol', 'Sniper rifle'],
  }),
  Devaronian: define({
    asiFixed: { Constitution: 2, Charisma: 1 },
    size: 'Medium',
    speed: 30,
    languages: ['Galactic Basic', 'Devaronese'],
    skillChoices: [
      { label: 'Curiosity', count: 1, from: ['Survival', 'Investigation'] },
      { label: 'Silver Tongue', count: 1, from: ['Deception', 'Persuasion'] },
    ],
  }),
  'Droid, Class I': droid({
    asiFixed: { Intelligence: 2 },
    asiVariants: plusOne('Wisdom', 'Charisma'),
    size: 'Medium',
    speed: 25,
    languages: ['Galactic Basic', BINARY_UNDERSTAND],
    extraLanguages: 1,
    skillChoices: [{ label: 'Knowledge Protocol', count: 2, from: MENTAL_SKILLS }],
  }),
  'Droid, Class II': droid({
    asiFixed: { Intelligence: 2 },
    asiVariants: plusOne('Dexterity', 'Wisdom'),
    size: 'Small',
    speed: 25,
    languages: ['Binary', BASIC_UNDERSTAND],
    extraLanguages: 1,
    extraLanguagesLabel: 'Extra language (understand only)',
    skillChoices: [{ label: 'Skill Protocol', count: 2, from: 'any' }],
    toolChoices: ["Integrated Engineering: specialist's kit"],
  }),
  'Droid, Class III': droid({
    asiFixed: { Charisma: 2 },
    asiVariants: plusOne('Intelligence', 'Wisdom'),
    size: 'Medium',
    speed: 25,
    languages: ['All registered languages'],
    skills: ['Lore'],
  }),
  'Droid, Class IV': droid({
    asiFixed: { Constitution: 2 },
    asiVariants: plusOne('Strength', 'Dexterity'),
    size: 'Medium',
    speed: 30,
    languages: ['Galactic Basic', BINARY_UNDERSTAND],
    extraLanguages: 1,
    armor: LIGHT_MEDIUM,
    weaponChoices: ['Martial Protocol: blaster or vibroweapon', 'Martial Protocol: blaster or vibroweapon'],
  }),
  'Droid, Class V': droid({
    asiFixed: { Strength: 2 },
    asiVariants: plusOne('Dexterity', 'Constitution'),
    size: 'Medium',
    speed: 30,
    languages: ['Binary', BASIC_UNDERSTAND],
    extraLanguages: 1,
    extraLanguagesLabel: 'Extra language (understand only)',
    skills: ['Athletics'],
    toolChoices: ["Manual Laborer: artisan's implements"],
  }),
  Duros: define({
    asiFixed: { Dexterity: 2, Intelligence: 1 },
    size: 'Medium',
    speed: 30,
    darkvision: 60,
    languages: ['Galactic Basic', 'Durese'],
    skills: ['Piloting', 'Lore'],
    tools: ["Surveyor's implements"],
  }),
  Ewok: define({
    asiFixed: { Dexterity: 2, Constitution: 1 },
    size: 'Small',
    speed: 25,
    climbSpeed: 25,
    languages: ['Ewokese', BASIC_UNDERSTAND],
    skills: ['Nature', 'Survival'],
    toolChoices: [`Musical Culture: ${INSTRUMENT}`],
  }),
  Gamorrean: define({
    asiFixed: { Strength: 2, Constitution: 1 },
    size: 'Medium',
    speed: 30,
    languages: ['Gamorrese', BASIC_UNDERSTAND],
    weapons: ['Vibroaxe', 'Vibromace', 'Vibrosword'],
    hpPerLevel: 1,
  }),
  Gungan: define({
    asiFixed: { Dexterity: 2, Strength: 1 },
    size: 'Medium',
    speed: 30,
    swimSpeed: 30,
    darkvision: 60,
    languages: ['Galactic Basic', 'Gungan'],
    armor: LIGHT_MEDIUM,
    weapons: ['Techstaff', 'Vibropike'],
  }),
  Human: define({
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
    skillChoices: [{ label: 'Human Versatility: skill', count: 1, from: 'any' }],
    toolChoices: ['Human Versatility: tool'],
    weaponChoices: ['Human Versatility: weapon'],
  }),
  Ithorian: define({
    asiFixed: { Charisma: 2, Wisdom: 1 },
    size: 'Medium',
    speed: 30,
    languages: ['Ithorese', BASIC_UNDERSTAND],
    skills: ['Nature'],
    tools: ['Bioanalysis kit'],
  }),
  Jawa: define({
    asiFixed: { Dexterity: 2, Intelligence: 1 },
    size: 'Small',
    speed: 25,
    darkvision: 60,
    languages: ['Jawaese', 'Jawa Trade Language', BASIC_UNDERSTAND],
    skills: ['Sleight of Hand'],
    tools: ["Tinker's implements"],
    innatePowers: [{ name: 'Ion Blast', ability: 'Intelligence', usage: 'At-will' }],
  }),
  'Kel Dor': define({
    asiFixed: { Wisdom: 2, Dexterity: 1 },
    size: 'Medium',
    speed: 30,
    darkvision: 60,
    languages: ['Galactic Basic', 'Kel Dor'],
  }),
  'Mon Calamari': define({
    asiFixed: { Charisma: 2 },
    asiVariants: plusOne('Intelligence', 'Wisdom'),
    size: 'Medium',
    speed: 30,
    swimSpeed: 30,
    darkvision: 60,
    languages: ['Galactic Basic', 'Mon Cal'],
    extraLanguages: 1,
    toolChoices: [`Musical: ${INSTRUMENT}`],
  }),
  Nautolan: define({
    asiFixed: { Dexterity: 2, Wisdom: 1 },
    size: 'Medium',
    speed: 30,
    swimSpeed: 30,
    darkvision: 60,
    languages: ['Galactic Basic', 'Nautila'],
    naturalArmor: { base: 12, label: 'Hide' },
  }),
  Rodian: define({
    asiFixed: { Dexterity: 2, Constitution: 1 },
    size: 'Medium',
    speed: 30,
    climbSpeed: 30,
    darkvision: 60,
    languages: ['Galactic Basic', 'Rodese'],
    skills: ['Survival', 'Stealth'],
  }),
  'Sith Pureblood': define({
    asiFixed: { Charisma: 2 },
    asiVariants: plusOne('Strength', 'Dexterity'),
    size: 'Medium',
    speed: 30,
    darkvision: 60,
    languages: ['Galactic Basic', 'Sith'],
    skills: ['Perception', 'Intimidation'],
    innatePowers: [{ name: 'Denounce', ability: 'Charisma', usage: 'At-will' }],
  }),
  Togruta: define({
    asiFixed: { Wisdom: 2 },
    asiVariants: plusOne('Strength', 'Dexterity'),
    size: 'Medium',
    speed: 30,
    tremorsense: 30,
    languages: ['Galactic Basic', 'Togruti'],
    skills: ['Survival'],
  }),
  Trandoshan: define({
    asiFixed: { Strength: 2, Wisdom: 1 },
    size: 'Medium',
    speed: 30,
    darkvision: 60,
    languages: ['Galactic Basic', 'Dosh'],
    naturalArmor: { base: 12, label: 'Hide' },
  }),
  Tusken: define({
    asiFixed: { Constitution: 2 },
    asiVariants: plusOne('Strength', 'Charisma'),
    size: 'Medium',
    speed: 30,
    languages: ['Tusken (spoken only)', 'Galactic Basic'],
    skills: ['Animal Handling', 'Survival'],
    weapons: ['Cycler rifle', 'Vibroaxe'],
    forbiddenCasters: ['Tech'],
    innatePowers: [{ name: 'Fear', ability: 'Charisma', usage: '1/day' }],
  }),
  "Twi'lek": define({
    asiFixed: { Charisma: 2, Dexterity: 1 },
    size: 'Medium',
    speed: 30,
    darkvision: 60,
    languages: ['Galactic Basic', "Twi'leki"],
    skills: ['Performance'],
    skillChoices: [{ label: 'Charismatic', count: 1, from: ['Deception', 'Persuasion'] }],
  }),
  Weequay: define({
    asiFixed: { Constitution: 2 },
    asiVariants: plusOne('Wisdom', 'Charisma'),
    size: 'Medium',
    speed: 30,
    languages: ['Galactic Basic', 'Sriluurian'],
    naturalArmor: { base: 13, label: 'Tanned' },
    weaponChoices: ['Weapon Training: vibroweapon or blaster', 'Weapon Training: vibroweapon or blaster'],
  }),
  Wookiee: define({
    asiFixed: { Strength: 2, Constitution: 1 },
    size: 'Medium',
    speed: 30,
    climbSpeed: 30,
    darkvision: 60,
    languages: ['Shyriiwook', BASIC_UNDERSTAND],
    skills: ['Intimidation'],
    naturalArmor: { base: 13, label: 'Hide' },
  }),
  Zabrak: define({
    asiFixed: { Constitution: 2 },
    asiVariants: plusOne('Strength', 'Dexterity'),
    size: 'Medium',
    speed: 30,
    languages: ['Galactic Basic', 'Zabraki'],
    skillChoices: [{ label: 'Coercive', count: 1, from: ['Persuasion', 'Intimidation'] }],
    toolChoices: ["Crafters: artisan's implements"],
    hpPerLevel: 1,
  }),
};

export function hiddenTraits(m: SpeciesMechanics): string[] {
  return [...DEFAULT_HIDDEN, ...(m.hiddenTraits ?? [])];
}
