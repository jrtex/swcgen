import type { Character } from '../model/character';
import { ABILITIES, type Ability } from '../model/types';
import { getManeuver, getPower, type ClassDef, type Species } from '../data';
import type { Derived } from './derive';
import { SLOT, STEPS, picks, type StepId } from './slots';

export const BASE_SCORE_MIN = 3;
export const BASE_SCORE_MAX = 18;

export interface Issue {
  step: StepId;
  severity: 'error' | 'warning';
  message: string;
  slotId?: string;
}

/**
 * Why `species` can't take `cls` (e.g. droids can't take forcecasting
 * classes), or null if allowed.
 */
export function speciesClassConflict(species: Species | null, cls: ClassDef | null): string | null {
  const forbidden = species?.mechanics?.forbiddenCasters ?? [];
  // Use the class's caster type, not level-1 casting: Scouts are techcasters but learn powers later.
  const type = cls?.raw.casterType;
  if (!species || !cls || (type !== 'Force' && type !== 'Tech') || !forbidden.includes(type)) return null;
  return `${species.id} can't take ${type.toLowerCase()}casting classes`;
}

/**
 * Best-effort check of a feat prerequisite for a level-1 character.
 * Returns a human-readable reason if it is (or may be) unmet, else null.
 */
export function featPrereqProblem(prereq: string | null, d: Derived): string | null {
  if (!prereq) return null;
  const p = prereq.trim();
  const lvl = p.match(/(\d+)(?:st|nd|rd|th) level/i);
  if (lvl && Number(lvl[1]) > 1) return `Requires ${lvl[0]}`;
  const ab = [...p.matchAll(/(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) (\d+)/g)];
  for (const [, a, n] of ab) {
    const total = d.abilities[a as Ability].total;
    if (total === null || total < Number(n)) return `Requires ${a} ${n}`;
  }
  if (/ability to cast force powers/i.test(p) && d.casting?.type !== 'Force') return 'Requires forcecasting';
  if (/ability to cast tech powers/i.test(p) && d.casting?.type !== 'Tech') return 'Requires techcasting';
  if (/ability to cast force or tech powers/i.test(p) && !d.casting) return 'Requires force or tech casting';
  if (/\d(?:st|nd|rd|th)-level (force|tech) powers/i.test(p)) return `Requires: ${p}`;
  const type = p.match(/^Type (.+)$/i);
  if (type) {
    const allowed = type[1].toLowerCase().split(/\s+or\s+|,\s*/).map((t) => t.trim());
    return allowed.includes(d.creatureType) ? null : `Requires creature type ${type[1]}`;
  }
  if (lvl || ab.length) return null;
  // Species/type or other free-form prerequisites — can't verify automatically.
  return `Check prerequisite: ${p}`;
}

/** Maneuver prerequisites are usually "Proficiency in X". */
function maneuverPrereqProblem(prereq: string | null, d: Derived): string | null {
  if (!prereq) return null;
  const m = prereq.match(/Proficiency in (.+)/i);
  if (m) {
    const skill = d.skills.find((s) => s.name.toLowerCase() === m[1].trim().toLowerCase());
    if (skill) return skill.proficient ? null : `Requires proficiency in ${skill.name}`;
  }
  return `Check prerequisite: ${prereq}`;
}

export function validate(c: Character, d: Derived): Issue[] {
  const issues: Issue[] = [];
  const err = (step: StepId, message: string, slotId?: string) => issues.push({ step, severity: 'error', message, slotId });
  const warn = (step: StepId, message: string, slotId?: string) =>
    issues.push({ step, severity: 'warning', message, slotId });

  // ---- Top-level selections ----
  if (!d.species) err('species', 'Choose a species.');
  else if (!d.species.enabled) err('species', `${d.species.id} is not supported yet.`);
  if (!d.cls) err('class', 'Choose a class.');
  const conflict = speciesClassConflict(d.species, d.cls);
  if (conflict) err('class', `${conflict}. Choose a different class or species.`);
  if (!d.background) err('background', 'Choose a background.');
  else if (!d.background.enabled) err('background', `${d.background.id} is not supported yet.`);
  if (!d.feat) err('feat', 'Choose a feat.');

  // ---- Ability scores ----
  for (const a of ABILITIES) {
    const v = c.baseScores[a];
    if (v === null) err('abilities', `Enter a ${a} score.`);
    else if (!Number.isInteger(v) || v < BASE_SCORE_MIN || v > BASE_SCORE_MAX)
      err('abilities', `${a} must be a whole number from ${BASE_SCORE_MIN} to ${BASE_SCORE_MAX}.`);
  }

  // ---- Slots ----
  const groupValues = new Map<string, { slotId: string; step: StepId; value: string }[]>();
  for (const s of d.slots) {
    const vals = picks(c, s.id).map((v) => v.trim()).filter(Boolean);
    if (s.options) {
      const bad = vals.filter((v) => !s.options!.includes(v));
      for (const v of bad) err(s.step, `${s.label}: "${s.optionLabels?.[v] ?? v}" is no longer a valid choice.`, s.id);
    }
    const unique = new Set(vals.map((v) => v.toLowerCase()));
    if (unique.size !== vals.length) err(s.step, `${s.label}: duplicate selections.`, s.id);
    if (vals.length < s.count) err(s.step, `${s.label}: choose ${s.count - vals.length} more.`, s.id);
    if (vals.length > s.count) err(s.step, `${s.label}: too many selected (max ${s.count}).`, s.id);
    if (s.distinctGroup) {
      const g = groupValues.get(s.distinctGroup) ?? [];
      vals.forEach((value) => g.push({ slotId: s.id, step: s.step, value }));
      groupValues.set(s.distinctGroup, g);
    }
  }
  for (const [group, entries] of groupValues) {
    const seen = new Map<string, string>();
    for (const e of entries) {
      const k = e.value.toLowerCase();
      if (seen.has(k) && seen.get(k) !== e.slotId) {
        err(e.step, `${e.value} is already chosen elsewhere (${group}). Pick a different one.`, e.slotId);
      }
      seen.set(k, e.slotId);
    }
  }

  // Skills granted twice by fixed grants vs. choices.
  const stepOrder = STEPS.map((s) => s.id);
  for (const skill of d.duplicateSkills) {
    const line = d.skills.find((s) => s.name === skill)!;
    // Attribute the problem to the latest step involved.
    const steps = d.slots
      .filter((s) => s.kind === 'skill' && picks(c, s.id).includes(skill))
      .map((s) => s.step);
    const step = steps.sort((a, b) => stepOrder.indexOf(b) - stepOrder.indexOf(a))[0] ?? 'background';
    const already = issues.some((i) => i.message.startsWith(`${skill} is already chosen`));
    if (!already) {
      err(step, `${skill} is granted by ${line.sources.join(' and ')}. Choose a different skill.`);
    }
  }

  // ---- Feat prerequisites ----
  if (d.feat) {
    const problem = featPrereqProblem(d.feat.raw.prerequisite, d);
    if (problem) warn('feat', `${d.feat.id}: ${problem} (GM approval).`);
  }

  // ---- Maneuver prerequisites ----
  for (const name of picks(c, SLOT.maneuvers)) {
    const man = getManeuver(name);
    const problem = man && maneuverPrereqProblem(man.prerequisite, d);
    if (problem) warn('class', `${name}: ${problem}.`, SLOT.maneuvers);
  }

  // ---- Power prerequisites ----
  const chosenPowers = new Set(picks(c, SLOT.powers));
  const innate = new Set(d.speciesPowers.map((sp) => sp.power.name));
  for (const name of chosenPowers) {
    const p = getPower(name);
    if (innate.has(name)) err('powers', `${name} is already known from your species. Pick another power.`, SLOT.powers);
    if (p?.prerequisite && !chosenPowers.has(p.prerequisite) && !innate.has(p.prerequisite)) {
      err('powers', `${name} requires ${p.prerequisite}. Learn it too or pick another power.`, SLOT.powers);
    }
  }

  // ---- Details ----
  if (!c.details.name.trim()) warn('details', 'Give your character a name.');

  return issues;
}

export function issuesByStep(issues: Issue[]): Record<StepId, Issue[]> {
  const out = Object.fromEntries(STEPS.map((s) => [s.id, [] as Issue[]])) as Record<StepId, Issue[]>;
  for (const i of issues) out[i.step].push(i);
  return out;
}
