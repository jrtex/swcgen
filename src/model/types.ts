export const ABILITIES = ['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma'] as const;
export type Ability = (typeof ABILITIES)[number];

export const ABILITY_ABBR: Record<Ability, string> = {
  Strength: 'STR',
  Dexterity: 'DEX',
  Constitution: 'CON',
  Intelligence: 'INT',
  Wisdom: 'WIS',
  Charisma: 'CHA',
};

export type ContentType = 'Core' | 'ExpandedContent';

// ---- Raw API record shapes (only the fields we use) ----

export interface RawTrait {
  name: string;
  description: string;
}

export interface RawSpecies {
  name: string;
  skinColorOptions: string | null;
  hairColorOptions: string | null;
  eyeColorOptions: string | null;
  distinctions: string | null;
  heightAverage: string | null;
  heightRollMod: string | null;
  weightAverage: string | null;
  weightRollMod: string | null;
  homeworld: string | null;
  language: string | null;
  traits: RawTrait[];
  contentType: ContentType;
}

export interface RawClass {
  name: string;
  summary: string;
  primaryAbility: string;
  levelChanges: Record<string, Record<string, string>>;
  hitDiceDieType: number;
  hitPointsAtFirstLevel: string;
  hitPointsAtFirstLevelNumber: number;
  armorProficiencies: string[];
  weaponProficiencies: string[];
  toolProficiencies: string[];
  savingThrows: Ability[];
  skillChoices: string;
  numSkillChoices: number;
  skillChoicesList: string[];
  classFeatureText: string;
  casterType: 'Force' | 'Tech' | 'None' | null;
}

export interface RawRollOption {
  name: string | null;
  roll: number;
  description: string | null;
}

export interface RawBackground {
  name: string;
  flavorText: string;
  skillProficiencies: string;
  toolProficiencies: string | null;
  languages: string | null;
  suggestedCharacteristics: string | null;
  featureName: string;
  featureText: string;
  featOptions: RawRollOption[];
  personalityTraitOptions: RawRollOption[];
  idealOptions: RawRollOption[];
  bondOptions: RawRollOption[];
  flawOptions: RawRollOption[];
  contentType: ContentType;
}

export interface RawFeat {
  name: string;
  prerequisite: string | null;
  text: string;
  attributesIncreased: string[] | null;
  contentType: ContentType;
  contentSource: string;
}

export type ForceAlignment = 'Light' | 'Dark' | 'Universal' | 'None';

export interface RawPower {
  name: string;
  powerType: 'Force' | 'Tech';
  prerequisite: string | null;
  level: number;
  castingPeriodText: string;
  range: string;
  duration: string;
  concentration: boolean;
  forceAlignment: ForceAlignment;
  description: string;
  contentType: ContentType;
}

export interface RawManeuver {
  name: string;
  description: string;
  prerequisite: string | null;
  type: 'Physical' | 'Mental' | 'General';
  contentType: ContentType;
}

export interface RawFightingStyle {
  name: string;
  description: string;
  contentType: ContentType;
}

export interface RawArchetype {
  name: string;
  className: string;
  /** Markdown: intro, then `### Feature` sections with level lines. */
  text: string;
  text2: string | null;
  /** Level -> class-table-style columns (casting archetypes only). */
  leveledTable: Record<string, { key: string; value: string }[]> | null;
  casterRatio: number;
  casterType: 'Force' | 'Tech' | 'None';
  contentType: ContentType;
}

export interface RawFightingMastery {
  name: string;
  text: string;
  contentType: ContentType;
}

export interface RawLightsaberForm {
  name: string;
  description: string;
  contentType: ContentType;
}

export interface RawSkill {
  name: string;
  baseAttribute: Ability;
}
