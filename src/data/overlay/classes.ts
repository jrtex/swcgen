import type { Ability } from '../../model/types';

/** Level-1 mechanics that the API only provides as prose. */
export interface ClassMechanics {
  tools: string[];
  /** Free-text tool choices. */
  toolChoices: string[];
  /** Unarmored Defense: AC = 10 + Dex + best of `abilities`. */
  unarmoredDefense?: { abilities: Ability[] };
  fightingStyle?: boolean;
  /** Number of proficiencies (skills or tools) to gain expertise in. */
  expertise?: number;
  /** Number of maneuvers known at level 1. */
  maneuvers?: number;
}

export const CLASS_MECHANICS: Record<string, ClassMechanics> = {
  Berserker: { tools: [], toolChoices: [], unarmoredDefense: { abilities: ['Constitution'] } },
  Consular: { tools: [], toolChoices: [] },
  Engineer: { tools: ["Tinker's implements"], toolChoices: ['Engineer: tool of your choice'] },
  Fighter: { tools: [], toolChoices: [], fightingStyle: true },
  Guardian: { tools: [], toolChoices: [] },
  Monk: { tools: [], toolChoices: [], unarmoredDefense: { abilities: ['Wisdom', 'Charisma'] } },
  Operative: { tools: [], toolChoices: ["Operative: specialist's kit"], expertise: 2 },
  Scholar: { tools: [], toolChoices: ['Scholar: tool of your choice'], maneuvers: 1 },
  Scout: { tools: [], toolChoices: [] },
  Sentinel: { tools: [], toolChoices: ["Sentinel: specialist's kit"] },
};
