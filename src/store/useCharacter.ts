import { createContext, useContext, useMemo } from 'react';
import { clampLevel, type Character } from '../model/character';
import type { Ability } from '../model/types';
import { derive, validate, issuesByStep, SLOT, type Derived, type Issue, type StepId } from '../rules';
import { useStore } from '.';

export interface CharacterCtx {
  c: Character;
  d: Derived;
  issues: Issue[];
  byStep: Record<StepId, Issue[]>;
  setChoice: (slotId: string, values: string[]) => void;
  setSpecies: (id: string | null) => void;
  setClass: (id: string | null) => void;
  setBackground: (id: string | null) => void;
  setFeat: (id: string | null) => void;
  setScore: (a: Ability, v: number | null) => void;
  /** Sets the level (1–20). Choices above the new level are kept but ignored. */
  setLevel: (n: number) => void;
  setDetail: (k: keyof Character['details'], v: string) => void;
}

/** Drop choices whose slot id starts with any of the given prefixes. */
function without(choices: Record<string, string[]>, ...prefixes: string[]) {
  return Object.fromEntries(Object.entries(choices).filter(([k]) => !prefixes.some((p) => k.startsWith(p))));
}

export function useCharacterState(id: string): CharacterCtx | null {
  const c = useStore((s) => s.characters[id]);
  const update = useStore((s) => s.update);

  return useMemo(() => {
    if (!c) return null;
    const d = derive(c);
    const issues = validate(c, d);
    const up = (fn: (c: Character) => Character) => update(id, fn);
    return {
      c,
      d,
      issues,
      byStep: issuesByStep(issues),
      setChoice: (slotId, values) =>
        up((c) => {
          // Changing a slot resets the slots that depend on it (ids nested under `<slotId>.`).
          let choices = { ...without(c.choices, `${slotId}.`), [slotId]: values };
          // Changing the species ASI variant resets its picks.
          if (slotId === SLOT.speciesAsiVariant) choices = { ...without(choices, 'species.asi.'), [slotId]: values };
          return { ...c, choices };
        }),
      setSpecies: (sid) =>
        up((c) => (c.speciesId === sid ? c : { ...c, speciesId: sid, choices: without(c.choices, 'species.') })),
      setClass: (cid) =>
        up((c) => (c.classId === cid ? c : { ...c, classId: cid, choices: without(c.choices, 'class.', SLOT.powers) })),
      setBackground: (bid) =>
        up((c) => (c.backgroundId === bid ? c : { ...c, backgroundId: bid, choices: without(c.choices, 'background.') })),
      setFeat: (fid) => up((c) => (c.featId === fid ? c : { ...c, featId: fid, choices: without(c.choices, 'feat.') })),
      setLevel: (n) => up((c) => ({ ...c, level: clampLevel(n) })),
      setScore: (a, v) => up((c) => ({ ...c, baseScores: { ...c.baseScores, [a]: v } })),
      setDetail: (k, v) => up((c) => ({ ...c, details: { ...c.details, [k]: v } })),
    };
  }, [c, id, update]);
}

export const CharacterContext = createContext<CharacterCtx | null>(null);

export function useCharacter(): CharacterCtx {
  const ctx = useContext(CharacterContext);
  if (!ctx) throw new Error('useCharacter outside CharacterContext');
  return ctx;
}
