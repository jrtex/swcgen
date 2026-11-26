import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { clampLevel, createCharacter, newId, parseCharacter, type Character } from '../model/character';
import { CAMPAIGN_FILE_KIND, isCampaignFile, parseCampaignFile, type Campaign, type CampaignFile } from '../model/campaign';
import { DEFAULT_ALIASES, migrateAliases, uniqueName, type AliasPack, type AliasSet, type AliasSettings } from '../aliases';

export type Theme = 'dark' | 'light';

interface Settings {
  includeExpanded: boolean;
  theme: Theme;
  aliases: AliasSettings;
}

/** What an import produced: a single character or a whole campaign. */
export type ImportResult = { kind: 'character'; id: string } | { kind: 'campaign'; id: string };

interface State {
  characters: Record<string, Character>;
  order: string[];
  campaigns: Record<string, Campaign>;
  campaignOrder: string[];
  settings: Settings;
  /** Creates a character, optionally inside a campaign. */
  create: (campaignId?: string | null) => string;
  /** Copies a character; the copy stays in the same campaign. */
  duplicate: (id: string) => string | null;
  remove: (id: string) => void;
  update: (id: string, fn: (c: Character) => Character) => void;
  /**
   * Imports a character file (into `campaignId`, if given) or a campaign file
   * (always as a new campaign). Throws on invalid input.
   */
  importJson: (text: string, campaignId?: string | null) => ImportResult;
  importCampaign: (file: CampaignFile) => string;
  createCampaign: (name: string) => string;
  updateCampaign: (id: string, patch: Partial<Pick<Campaign, 'name' | 'description' | 'aliasSetId'>>) => void;
  /** Deletes a campaign; its characters are kept, with no campaign. */
  deleteCampaign: (id: string) => void;
  /** Moves a character into a campaign (null = no campaign). */
  moveCharacter: (id: string, campaignId: string | null) => void;
  setSettings: (patch: Partial<Settings>) => void;
  /** Saves a new alias set (name made unique) and returns its id. */
  addAliasSet: (pack: AliasPack) => string;
  updateAliasSet: (id: string, patch: Partial<AliasPack>) => void;
  /**
   * Deletes a set. If it was the global default, the default goes back to Star
   * Wars; campaigns that used it switch to the Star Wars defaults.
   */
  deleteAliasSet: (id: string) => void;
  /** The global (outside campaigns) set; null = Star Wars defaults. */
  setActiveAliasSet: (id: string | null) => void;
}

type Persisted = Pick<State, 'characters' | 'order' | 'campaigns' | 'campaignOrder' | 'settings'>;

const safeStorage = createJSONStorage(() => {
  try {
    const k = '__swcgen_probe__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return localStorage;
  } catch {
    // Private mode / blocked storage: fall back to in-memory.
    const mem = new Map<string, string>();
    return {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    };
  }
});

const samePack = (a: AliasPack, b: AliasPack) =>
  a.name.trim().toLowerCase() === b.name.trim().toLowerCase() &&
  a.entries.length === b.entries.length &&
  a.entries.every((x, i) => {
    const y = b.entries[i];
    return x.from === y.from && x.to === y.to && x.wholeWord === y.wholeWord;
  });

/** Brings persisted state from any older version up to the current shape. */
export function migrateState(persisted: unknown, version: number): Persisted {
  const s = persisted as Persisted;
  if (version < 2 && s?.characters) {
    // v1 -> v2: characters gain a numeric level (all were level 1).
    for (const [id, c] of Object.entries(s.characters)) {
      s.characters[id] = { ...c, schemaVersion: 2, level: 1 };
    }
  }
  if (version < 3 && s?.settings) {
    // v2 -> v3: settings gain setting aliases (off by default).
    s.settings = { ...s.settings, aliases: s.settings.aliases ?? DEFAULT_ALIASES };
  }
  if (version < 4 && s?.settings) {
    // v3 -> v4: the single alias pack becomes a list of named sets.
    s.settings = { ...s.settings, aliases: migrateAliases(s.settings.aliases) };
  }
  if (version < 5 && s) {
    // v4 -> v5: campaigns; every existing character starts with no campaign.
    s.campaigns = s.campaigns ?? {};
    s.campaignOrder = s.campaignOrder ?? [];
    for (const [id, c] of Object.entries(s.characters ?? {})) {
      s.characters[id] = { ...c, campaignId: c.campaignId ?? null };
    }
  }
  return s;
}

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const setAliases = (fn: (a: AliasSettings) => AliasSettings) =>
        set((s) => ({ settings: { ...s.settings, aliases: fn(s.settings.aliases) } }));
      const validCampaign = (id: string | null | undefined) => (id && get().campaigns[id] ? id : null);
      const addCharacter = (c: Character) =>
        set((s) => ({ characters: { ...s.characters, [c.id]: c }, order: [c.id, ...s.order] }));
      return {
        characters: {},
        order: [],
        campaigns: {},
        campaignOrder: [],
        settings: { includeExpanded: false, theme: 'dark', aliases: DEFAULT_ALIASES },

        create: (campaignId) => {
          const c = { ...createCharacter(), campaignId: validCampaign(campaignId) };
          addCharacter(c);
          return c.id;
        },

        duplicate: (id) => {
          const src = get().characters[id];
          if (!src) return null;
          const now = new Date().toISOString();
          const copy: Character = {
            ...structuredClone(src),
            id: newId(),
            createdAt: now,
            updatedAt: now,
            details: { ...src.details, name: src.details.name ? `${src.details.name} (copy)` : '' },
          };
          addCharacter(copy);
          return copy.id;
        },

        remove: (id) =>
          set((s) => {
            const characters = { ...s.characters };
            delete characters[id];
            return { characters, order: s.order.filter((x) => x !== id) };
          }),

        update: (id, fn) =>
          set((s) => {
            const c = s.characters[id];
            if (!c) return s;
            return { characters: { ...s.characters, [id]: { ...fn(c), updatedAt: new Date().toISOString() } } };
          }),

        importJson: (text, campaignId) => {
          const json: unknown = JSON.parse(text);
          if (isCampaignFile(json)) return { kind: 'campaign', id: get().importCampaign(parseCampaignFile(json)) };
          const parsed = parseCharacter(json);
          // Never overwrite an existing character on import.
          const c = { ...parsed, id: get().characters[parsed.id] ? newId() : parsed.id, campaignId: validCampaign(campaignId) };
          addCharacter(c);
          return { kind: 'character', id: c.id };
        },

        importCampaign: (file) => {
          let aliasSetId: string | null = null;
          if (file.aliasSet) {
            const pack = file.aliasSet;
            aliasSetId = get().settings.aliases.sets.find((x) => samePack(x, pack))?.id ?? get().addAliasSet(pack);
          }
          const s = get();
          const now = new Date().toISOString();
          const campaign: Campaign = {
            id: newId(),
            name: uniqueName(file.campaign.name, Object.values(s.campaigns).map((x) => x.name)),
            description: file.campaign.description,
            aliasSetId,
            createdAt: now,
            updatedAt: now,
          };
          const taken = new Set(Object.keys(s.characters));
          const imported = file.characters.map((c) => {
            const id = taken.has(c.id) ? newId() : c.id;
            taken.add(id);
            return { ...c, id, campaignId: campaign.id };
          });
          set((st) => ({
            campaigns: { ...st.campaigns, [campaign.id]: campaign },
            campaignOrder: [campaign.id, ...st.campaignOrder],
            characters: { ...st.characters, ...Object.fromEntries(imported.map((c) => [c.id, c])) },
            order: [...imported.map((c) => c.id), ...st.order],
          }));
          return campaign.id;
        },

        createCampaign: (name) => {
          const now = new Date().toISOString();
          const c: Campaign = {
            id: newId(),
            name: uniqueName(name, Object.values(get().campaigns).map((x) => x.name)),
            description: '',
            aliasSetId: null,
            createdAt: now,
            updatedAt: now,
          };
          set((s) => ({ campaigns: { ...s.campaigns, [c.id]: c }, campaignOrder: [c.id, ...s.campaignOrder] }));
          return c.id;
        },

        updateCampaign: (id, patch) =>
          set((s) => {
            const c = s.campaigns[id];
            if (!c) return s;
            return { campaigns: { ...s.campaigns, [id]: { ...c, ...patch, updatedAt: new Date().toISOString() } } };
          }),

        deleteCampaign: (id) =>
          set((s) => {
            const campaigns = { ...s.campaigns };
            delete campaigns[id];
            const characters = Object.fromEntries(
              Object.entries(s.characters).map(([k, c]) => [k, c.campaignId === id ? { ...c, campaignId: null } : c]),
            );
            return { campaigns, campaignOrder: s.campaignOrder.filter((x) => x !== id), characters };
          }),

        moveCharacter: (id, campaignId) => {
          const target = validCampaign(campaignId);
          set((s) => {
            const c = s.characters[id];
            if (!c || c.campaignId === target) return s;
            return { characters: { ...s.characters, [id]: { ...c, campaignId: target } } };
          });
        },

        setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

        addAliasSet: (pack) => {
          const { sets } = get().settings.aliases;
          const added: AliasSet = { id: newId(), name: uniqueName(pack.name, sets.map((x) => x.name)), entries: pack.entries };
          setAliases((a) => ({ ...a, sets: [...a.sets, added] }));
          return added.id;
        },

        updateAliasSet: (id, patch) =>
          setAliases((a) => ({ ...a, sets: a.sets.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),

        deleteAliasSet: (id) => {
          setAliases((a) => ({ sets: a.sets.filter((x) => x.id !== id), activeId: a.activeId === id ? null : a.activeId }));
          set((s) => ({
            campaigns: Object.fromEntries(
              Object.entries(s.campaigns).map(([k, c]) => [k, c.aliasSetId === id ? { ...c, aliasSetId: null } : c]),
            ),
          }));
        },

        setActiveAliasSet: (id) => setAliases((a) => ({ ...a, activeId: id })),
      };
    },
    {
      name: 'swcgen',
      version: 5,
      storage: safeStorage,
      migrate: (persisted, version) => migrateState(persisted, version) as State,
      partialize: (s): Persisted => ({
        characters: s.characters,
        order: s.order,
        campaigns: s.campaigns,
        campaignOrder: s.campaignOrder,
        settings: s.settings,
      }),
    },
  ),
);

/** Sets a character's level (clamped to 1–20); other choices are kept. */
export function setLevel(id: string, level: number) {
  useStore.getState().update(id, (c) => ({ ...c, level: clampLevel(level) }));
}

/** Characters of a campaign (null = no campaign), in roster order. */
export function charactersIn(s: Pick<State, 'characters' | 'order'>, campaignId: string | null): Character[] {
  return s.order.map((id) => s.characters[id]).filter((c): c is Character => !!c && (c.campaignId ?? null) === campaignId);
}

/** A character as written to an export file: campaign membership is local and left out. */
export function characterForExport(c: Character): Omit<Character, 'campaignId'> {
  const { campaignId, ...rest } = c;
  return rest;
}

/** Builds the export file for a campaign, or null if it doesn't exist. */
export function buildCampaignFile(s: Pick<State, 'characters' | 'order' | 'campaigns' | 'settings'>, id: string) {
  const campaign = s.campaigns[id];
  if (!campaign) return null;
  const set = campaign.aliasSetId ? s.settings.aliases.sets.find((x) => x.id === campaign.aliasSetId) : undefined;
  return {
    kind: CAMPAIGN_FILE_KIND,
    version: 1,
    campaign: { name: campaign.name, description: campaign.description },
    aliasSet: set ? { name: set.name, entries: set.entries } : null,
    characters: charactersIn(s, id).map(characterForExport),
  };
}

function downloadJson(data: unknown, baseName: string, ext: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${baseName.replace(/[^\w-]+/g, '_').toLowerCase()}.${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCharacter(c: Character) {
  downloadJson(characterForExport(c), c.details.name || 'character', 'swcgen.json');
}

export function exportCampaign(id: string) {
  const file = buildCampaignFile(useStore.getState(), id);
  if (file) downloadJson(file, file.campaign.name || 'campaign', 'campaign.json');
}

export function exportAliasPack(pack: AliasPack) {
  downloadJson(pack, pack.name || 'setting', 'aliases.json');
}
