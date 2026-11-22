import type { Ability } from '../../model/types';
import type { OptionChoice } from './classOptions';

/**
 * A mechanic gained from an archetype feature that the API only provides as
 * prose. Choices become slots under `class.archetype.<key>`.
 */
export type ArchetypeGrant =
  /** Fixed proficiencies. `armorIfProficient` replaces `armor` if you already have all of it. */
  | {
      level: number;
      kind: 'proficiencies';
      armor?: string[];
      armorIfProficient?: string[];
      weapons?: string[];
      tools?: string[];
    }
  /** A build choice made with this feature. `when` limits it to a value of another archetype choice. */
  | { level: number; kind: 'choice'; feature: string; key: string; choice: OptionChoice; when?: { key: string; value: string } }
  /** Choose `count` of the `####` options inside the named archetype feature. */
  | { level: number; kind: 'featureOption'; feature: string; count: number }
  /** Gain a lightsaber form; with several `forms`, choose one (key `form`). */
  | { level: number; kind: 'lightsaberForm'; feature: string; forms: string[] }
  /** Unarmored Defense: AC = 10 + DEX + the best of `abilities`. */
  | { level: number; kind: 'unarmoredDefense'; feature: string; abilities: Ability[] }
  /** Capstone increases that also raise the maximum (see LevelGrant in classes.ts). */
  | {
      level: number;
      kind: 'abilityIncrease';
      feature: string;
      fixed: Partial<Record<Ability, number>>;
      choice?: { from: Ability[]; amount: number };
    };

export interface ArchetypeMechanics {
  grants: ArchetypeGrant[];
  /** A `##### heading` markdown table in the text whose columns replace the class table's (e.g. Maneuvers Known). */
  tableHeading?: string;
}

const WIS_OR_CHA: Ability[] = ['Wisdom', 'Charisma'];
const HEAVY: ArchetypeGrant = { level: 3, kind: 'proficiencies', armor: ['Heavy armor'] };
const ARTISAN_TOOL = (level: number, feature: string): ArchetypeGrant => ({
  level,
  kind: 'choice',
  feature,
  key: 'tool',
  choice: { kind: 'tool', count: 1, label: "Artisan's implements of your choice" },
});

/** Every core archetype, keyed by name. Archetypes with no build choices or stat effects have no grants. */
export const ARCHETYPE_MECHANICS: Record<string, ArchetypeMechanics> = {
  // ---- Berserker ----
  'Ballistic Approach': {
    grants: [{ level: 3, kind: 'proficiencies', weapons: ['Martial blasters with the burst or rapid property'] }],
  },
  'Cyclone Approach': { grants: [] },
  'Juggernaut Approach': { grants: [HEAVY] },
  'Marauder Approach': { grants: [] },

  // ---- Consular ----
  'Way of Balance': { grants: [] },
  'Way of Lightning': { grants: [] },
  'Way of Suggestion': { grants: [] },
  'Way of the Sage': { grants: [] },

  // ---- Engineer ----
  'Armormech Engineering': {
    grants: [{ level: 3, kind: 'proficiencies', tools: ["Armormech's implements"], armor: ['Medium armor', 'Heavy armor'] }],
  },
  'Armstech Engineering': {
    grants: [
      {
        level: 3,
        kind: 'proficiencies',
        tools: ["Armstech's implements"],
        armor: ['Medium armor'],
        weapons: ['Martial blasters', 'Martial vibroweapons'],
      },
    ],
  },
  'Gadgeteer Engineering': { grants: [{ level: 3, kind: 'proficiencies', tools: ["Gadgeteer's implements"] }] },
  'Unstable Engineering': { grants: [ARTISAN_TOOL(3, 'Bonus Proficiencies')] },

  // ---- Fighter ----
  'Assault Specialist': { grants: [] },
  'Blademaster Specialist': {
    grants: [{ level: 3, kind: 'unarmoredDefense', feature: 'Unarmored Defense', abilities: ['Strength'] }],
  },
  'Shield Specialist': { grants: [] },
  'Tactical Specialist': {
    tableHeading: 'Tactical Superiority',
    grants: [
      ARTISAN_TOOL(3, 'Bonus Proficiencies'),
      {
        level: 3,
        kind: 'choice',
        feature: 'Maneuver Versatility',
        key: 'versatile',
        choice: { kind: 'knownManeuvers', base: 2, extraAt: [5, 9, 13, 17] },
      },
    ],
  },

  // ---- Guardian ----
  'Makashi Form': {
    grants: [
      { level: 3, kind: 'lightsaberForm', feature: 'Form Basics', forms: ['Makashi Form'] },
      { level: 20, kind: 'abilityIncrease', feature: 'Master of Contention', fixed: { Dexterity: 2 }, choice: { from: WIS_OR_CHA, amount: 2 } },
    ],
  },
  'Niman Form': {
    grants: [
      { level: 3, kind: 'lightsaberForm', feature: 'Form Basics', forms: ['Niman Form'] },
      { level: 20, kind: 'abilityIncrease', feature: 'Master of Moderation', fixed: { Dexterity: 2 }, choice: { from: WIS_OR_CHA, amount: 2 } },
    ],
  },
  'Shien/Djem So Form': {
    grants: [
      HEAVY,
      { level: 3, kind: 'lightsaberForm', feature: 'Form Basics', forms: ['Shien Form', 'Djem So Form'] },
      {
        level: 7,
        kind: 'choice',
        feature: 'Determination',
        key: 'negotiations',
        when: { key: 'form', value: 'Shien Form' },
        choice: { kind: 'skill', count: 1, from: ['Intimidation', 'Persuasion'] },
      },
      { level: 20, kind: 'abilityIncrease', feature: 'Master of Perseverance', fixed: { Strength: 2, Constitution: 2 } },
    ],
  },
  'Soresu Form': {
    grants: [
      HEAVY,
      { level: 3, kind: 'lightsaberForm', feature: 'Form Basics', forms: ['Soresu Form'] },
      { level: 20, kind: 'abilityIncrease', feature: 'Master of Resilience', fixed: { Constitution: 2 }, choice: { from: WIS_OR_CHA, amount: 2 } },
    ],
  },

  // ---- Monk ----
  'Crimson Order': {
    grants: [
      { level: 3, kind: 'proficiencies', armor: ['Light armor', 'Medium armor'], armorIfProficient: ['Heavy armor'] },
      {
        level: 3,
        kind: 'choice',
        feature: 'Crimson Armaments',
        key: 'kata',
        choice: { kind: 'weapon', count: 1, label: 'Kata weapon (can change after a short rest)' },
      },
    ],
  },
  'Echani Order': {
    grants: [
      {
        level: 3,
        kind: 'choice',
        feature: 'Echani Weapons',
        key: 'weapons',
        choice: { kind: 'weapon', count: 2, label: 'Echani weapons: one vibroweapon and one blaster' },
      },
      ...[6, 11, 17].map(
        (level): ArchetypeGrant => ({
          level,
          kind: 'choice',
          feature: 'Echani Weapons',
          key: `weapons.${level}`,
          choice: { kind: 'weapon', count: 1, label: 'Additional Echani weapon type' },
        }),
      ),
    ],
  },
  'Matukai Order': { grants: [] },
  'Nightsister Order': { grants: [] },

  // ---- Operative ----
  'Acquisitions Practice': { grants: [] },
  'Beguiler Practice': { grants: [] },
  'Lethality Practice': { grants: [] },
  'Sharpshooter Practice': {
    grants: [
      {
        level: 3,
        kind: 'choice',
        feature: 'Assume the Position',
        key: 'blasters',
        choice: { kind: 'weapon', count: 2, label: 'Martial blasters' },
      },
    ],
  },

  // ---- Scholar ----
  'Gambler Pursuit': {
    grants: [
      { level: 3, kind: 'choice', feature: "Gambler's Aptitude", key: 'tool', choice: { kind: 'tool', count: 1, label: 'Gaming set' } },
      {
        level: 3,
        kind: 'choice',
        feature: "Gambler's Aptitude",
        key: 'skill',
        choice: { kind: 'skill', count: 1, from: ['Insight', 'Deception', 'Persuasion', 'Sleight of Hand'] },
      },
    ],
  },
  'Physician Pursuit': {
    grants: [
      { level: 3, kind: 'proficiencies', tools: ["Biochemist's kit"] },
      { level: 3, kind: 'choice', feature: 'Medical Practitioner', key: 'skill', choice: { kind: 'skill', count: 1, from: ['Medicine', 'Nature'] } },
    ],
  },
  'Politician Pursuit': {
    grants: [
      { level: 3, kind: 'choice', feature: 'Silver Tongue', key: 'languages', choice: { kind: 'language', count: 2 } },
      {
        level: 3,
        kind: 'choice',
        feature: 'Silver Tongue',
        key: 'skill',
        choice: { kind: 'skill', count: 1, from: ['Deception', 'Intimidation', 'Performance', 'Persuasion'] },
      },
    ],
  },
  'Tactician Pursuit': {
    grants: [{ level: 3, kind: 'proficiencies', weapons: ['Martial blasters', 'Martial vibroweapons'] }],
  },

  // ---- Scout ----
  'Bulwark Technique': { grants: [HEAVY] },
  'Hunter Technique': {
    grants: [
      { level: 3, kind: 'featureOption', feature: "Hunter's Prey", count: 1 },
      { level: 7, kind: 'featureOption', feature: 'Defensive Tactics', count: 1 },
      { level: 11, kind: 'featureOption', feature: 'Multiattack', count: 1 },
      { level: 15, kind: 'featureOption', feature: "Superior Hunter's Defense", count: 1 },
    ],
  },
  'Slayer Technique': { grants: [HEAVY] },
  'Stalker Technique': { grants: [] },

  // ---- Sentinel ----
  'Path of Focus': { grants: [] },
  'Path of Shadows': { grants: [] },
  'Path of the Corsair': {
    grants: [
      { level: 3, kind: 'proficiencies', tools: ['Demolitions kit'] },
      { level: 3, kind: 'choice', feature: 'Bonus Proficiencies', key: 'blasters', choice: { kind: 'weapon', count: 3, label: 'Blasters' } },
    ],
  },
  'Path of the Forceblade': { grants: [] },
};
