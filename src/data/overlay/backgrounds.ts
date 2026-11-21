/**
 * Background tool and language grants, hand-encoded from the API prose.
 * Skill choices ("Choose two from A, B, C, and D") are parsed automatically in
 * src/data/index.ts.
 */
export interface BackgroundMechanics {
  tools: string[];
  /** Free-text tool choices; each label is one tool to pick. */
  toolChoices: string[];
  languages: string[];
  extraLanguages: number;
}

const KITS = 'demolitions kit, security kit, or slicer’s kit';

export const BACKGROUND_MECHANICS: Record<string, BackgroundMechanics> = {
  Agent: { tools: [], toolChoices: [], languages: [], extraLanguages: 2 },
  'Bounty Hunter': { tools: [], toolChoices: [KITS], languages: [], extraLanguages: 1 },
  Criminal: { tools: [], toolChoices: ['Gaming set', KITS], languages: [], extraLanguages: 0 },
  Entertainer: { tools: ['Disguise kit'], toolChoices: ['Musical instrument'], languages: [], extraLanguages: 0 },
  'Force Adept': {
    tools: [],
    toolChoices: ["Artisan's implements, gaming set, or musical instrument", "Artisan's implements, gaming set, or musical instrument"],
    languages: [],
    extraLanguages: 0,
  },
  Gambler: { tools: [], toolChoices: ['Gaming set', 'Gaming set'], languages: [], extraLanguages: 0 },
  Investigator: { tools: [], toolChoices: [], languages: [], extraLanguages: 2 },
  Jedi: { tools: ["Artificer's tools"], toolChoices: [], languages: [], extraLanguages: 1 },
  Mandalorian: { tools: [], toolChoices: ["Artisan's implements"], languages: ["Mando'a"], extraLanguages: 0 },
  Mercenary: { tools: [], toolChoices: ['Gaming set'], languages: [], extraLanguages: 1 },
  Noble: { tools: [], toolChoices: ['Gaming set'], languages: [], extraLanguages: 1 },
  Nomad: { tools: [], toolChoices: ['Musical instrument'], languages: [], extraLanguages: 1 },
  Outlaw: { tools: ['Disguise kit'], toolChoices: [], languages: [], extraLanguages: 1 },
  Pirate: { tools: [], toolChoices: ['Gaming set', KITS], languages: [], extraLanguages: 0 },
  Scientist: { tools: [], toolChoices: ['Tool of your choice'], languages: [], extraLanguages: 1 },
  Scoundrel: { tools: ['Disguise kit', 'Forgery kit'], toolChoices: [], languages: [], extraLanguages: 0 },
  Sith: { tools: ["Artificer's tools"], toolChoices: [], languages: [], extraLanguages: 1 },
  Smuggler: { tools: [], toolChoices: ['Gaming set', KITS], languages: [], extraLanguages: 0 },
  Soldier: { tools: [], toolChoices: ['Gaming set'], languages: [], extraLanguages: 1 },
  Spacer: { tools: [], toolChoices: ["Chef's kit, mechanic's kit, or gaming set"], languages: [], extraLanguages: 1 },
};
