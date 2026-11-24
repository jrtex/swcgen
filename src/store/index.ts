import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { clampLevel, createCharacter, newId, parseCharacter, type Character } from '../model/character';
import { DEFAULT_ALIASES, type AliasPack, type AliasSettings } from '../aliases';

export type Theme = 'dark' | 'light';

interface Settings {
  includeExpanded: boolean;
  theme: Theme;
  aliases: AliasSettings;
}

interface State {
  characters: Record<string, Character>;
  order: string[];
  settings: Settings;
  create: () => string;
  duplicate: (id: string) => string | null;
  remove: (id: string) => void;
  update: (id: string, fn: (c: Character) => Character) => void;
  importJson: (text: string) => string;
  setSettings: (patch: Partial<Settings>) => void;
}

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

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      characters: {},
      order: [],
      settings: { includeExpanded: false, theme: 'dark', aliases: DEFAULT_ALIASES },

      create: () => {
        const c = createCharacter();
        set((s) => ({ characters: { ...s.characters, [c.id]: c }, order: [c.id, ...s.order] }));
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
        set((s) => ({ characters: { ...s.characters, [copy.id]: copy }, order: [copy.id, ...s.order] }));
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

      importJson: (text) => {
        const parsed = parseCharacter(JSON.parse(text));
        // Never overwrite an existing character on import.
        const c = get().characters[parsed.id] ? { ...parsed, id: newId() } : parsed;
        set((s) => ({ characters: { ...s.characters, [c.id]: c }, order: [c.id, ...s.order] }));
        return c.id;
      },

      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
    }),
    {
      name: 'swcgen',
      version: 3,
      storage: safeStorage,
      migrate: (persisted, version) => {
        const s = persisted as Pick<State, 'characters' | 'order' | 'settings'>;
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
        return s as State;
      },
      partialize: (s) => ({ characters: s.characters, order: s.order, settings: s.settings }),
    },
  ),
);

/** Sets a character's level (clamped to 1–20); other choices are kept. */
export function setLevel(id: string, level: number) {
  useStore.getState().update(id, (c) => ({ ...c, level: clampLevel(level) }));
}

export function exportCharacter(c: Character) {
  const blob = new Blob([JSON.stringify(c, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = (c.details.name || 'character').replace(/[^\w-]+/g, '_').toLowerCase();
  a.href = url;
  a.download = `${slug}.swcgen.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportAliasPack(pack: AliasPack) {
  const blob = new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = (pack.name || 'setting').replace(/[^\w-]+/g, '_').toLowerCase();
  a.href = url;
  a.download = `${slug}.aliases.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
