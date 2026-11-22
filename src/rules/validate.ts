import type { Character } from '../model/character';
import { ABILITIES, type Ability } from '../model/types';
import { availableOptions, getFeat, getManeuver, getPower, type ClassDef, type Species } from '../data';
import type { Derived } from './derive';
import { SLOT, STEPS, hpChoice, picks, type StepId } from './slots';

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

const ABILITY_RE = '(?:Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)';

export interface PrereqResult {
  /** Human-readable reason, or null if met. */
  problem: string | null;
  /** True when the problem was checked automatically (so the pick can be blocked). */
  hard: boolean;
}

/**
 * Checks a feat prerequisite against the character. Machine-checkable parts
 * (level, ability scores, casting, creature type, size, other feats) are
 * checked; anything else is reported as "Check prerequisite".
 */
export function checkFeatPrereq(prereq: string | null, d: Derived, self?: string): PrereqResult {
  if (!prereq) return { problem: null, hard: false };
  let rest = prereq.trim();
  const fail = (problem: string): PrereqResult => ({ problem, hard: true });

  const lvl = rest.match(/(\d+)(?:st|nd|rd|th) level/i);
  if (lvl) {
    if (Number(lvl[1]) > d.level) return fail(`Requires ${lvl[0]}`);
    rest = rest.replace(lvl[0], '');
  }
  // "Dexterity, Intelligence, Wisdom, or Charisma 13": any one of them.
  const anyOf = rest.match(new RegExp(`((?:${ABILITY_RE},?\\s+)+or\\s+${ABILITY_RE}) (\\d+)`));
  if (anyOf) {
    const names = anyOf[1].match(new RegExp(ABILITY_RE, 'g')) as Ability[];
    const ok = names.some((a) => (d.abilities[a].total ?? 0) >= Number(anyOf[2]));
    if (!ok) return fail(`Requires ${anyOf[0]}`);
    rest = rest.replace(anyOf[0], '');
  }
  for (const [text, a, n] of [...rest.matchAll(new RegExp(`(${ABILITY_RE}) (\\d+)`, 'g'))]) {
    const total = d.abilities[a as Ability].total;
    if (total === null || total < Number(n)) return fail(`Requires ${a} ${n}`);
    rest = rest.replace(text, '');
  }
  const leveledCasting = rest.match(/the ability to cast (\d)(?:st|nd|rd|th)-level (force|tech) powers/i);
  if (leveledCasting) {
    const [text, n, type] = leveledCasting;
    if (d.casting?.type.toLowerCase() !== type.toLowerCase() || d.casting.maxPowerLevel < Number(n)) {
      return fail(`Requires ${text.replace(/^the /, '')}`);
    }
    rest = rest.replace(text, '');
  }
  const casting = rest.match(/the ability to cast (force or tech|force|tech) powers/i);
  if (casting) {
    const want = casting[1].toLowerCase();
    const have = d.casting?.type.toLowerCase();
    if (want === 'force or tech' ? !have : have !== want) return fail(`Requires ${want} casting`);
    rest = rest.replace(casting[0], '');
  }
  const type = rest.match(/Type (\w+(?:(?:\s+or\s+|,\s*)\w+)*)/i);
  if (type) {
    const allowed = type[1].toLowerCase().split(/\s+or\s+|,\s*/).map((t) => t.trim());
    if (!allowed.includes(d.creatureType)) return fail(`Requires creature type ${type[1]}`);
    rest = rest.replace(type[0], '');
  }
  const size = rest.match(/size (\w+)/i);
  if (size) {
    if (d.size && d.size.toLowerCase() !== size[1].toLowerCase()) return fail(`Requires size ${size[1]}`);
    if (!d.size) return { problem: `Check prerequisite: size ${size[1]}`, hard: false };
    rest = rest.replace(size[0], '');
  }
  const featReq = rest.match(/([A-Z][\w' -]*?) feat\b/);
  if (featReq) {
    const name = featReq[1].trim();
    if (!d.feats.some((f) => f.feat.id === name && f.feat.id !== self)) return fail(`Requires the ${name} feat`);
    rest = rest.replace(featReq[0], '');
  }
  if (/[a-z]/i.test(rest.replace(/\band\b|\bthe\b/gi, ''))) {
    return { problem: `Check prerequisite: ${prereq.trim()}`, hard: false };
  }
  return { problem: null, hard: false };
}

/** Feat prerequisite problem as text (or null). */
export function featPrereqProblem(prereq: string | null, d: Derived): string | null {
  return checkFeatPrereq(prereq, d).problem;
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
  const archType = d.archetype?.raw.casterType;
  if (d.species && d.archetype && (archType === 'Force' || archType === 'Tech') && d.species.mechanics?.forbiddenCasters.includes(archType)) {
    err('levels', `${d.species.id} can't take ${archType.toLowerCase()}casting archetypes like ${d.archetype.id}.`, SLOT.archetype);
  }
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
    const once = vals.filter((v) => !s.repeatable?.includes(v));
    if (new Set(once.map((v) => v.toLowerCase())).size !== once.length) err(s.step, `${s.label}: duplicate selections.`, s.id);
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

  // ---- Levels: hit points, ability maximums, feats ----
  for (const l of d.hpLevels) {
    if (l.mode !== 'rolled' || l.die !== null) continue;
    const { value } = hpChoice(c, l.level) as { value: number | null };
    err(
      'levels',
      value === null
        ? `Level ${l.level}: enter your hit die roll.`
        : `Level ${l.level}: hit die roll must be a whole number from 1 to ${d.hitDie}.`,
      SLOT.levelHp(l.level),
    );
  }
  for (const a of ABILITIES) {
    const line = d.abilities[a];
    if (line.overflow > 0) {
      warn('levels', `${a} can't go above ${line.max}; ${line.overflow} point${line.overflow > 1 ? 's' : ''} of increase wasted.`);
    }
  }
  const featCounts = new Map<string, number>();
  for (const { feat } of d.feats) featCounts.set(feat.id, (featCounts.get(feat.id) ?? 0) + 1);
  for (const s of d.slots) {
    if (s.kind !== 'feat') continue;
    const f = getFeat(picks(c, s.id)[0] ?? null);
    if (!f) continue;
    if ((featCounts.get(f.id) ?? 0) > 1 && !f.repeatable) {
      err('levels', `Level ${s.level}: you already have ${f.id}, and it can't be taken twice.`, s.id);
    }
    const { problem, hard } = checkFeatPrereq(f.raw.prerequisite, d, f.id);
    if (problem && hard) err('levels', `Level ${s.level}: ${f.id}: ${problem}.`, s.id);
    else if (problem) warn('levels', `Level ${s.level}: ${f.id}: ${problem} (GM approval).`, s.id);
  }

  // ---- Class option prerequisites (level and other options) ----
  if (d.cls) {
    const taken = picks(c, SLOT.classOptions);
    const options = availableOptions(d.cls, d.archetype);
    for (const name of new Set(taken)) {
      const opt = options.find((o) => o.name === name);
      if (!opt) continue;
      if (opt.minLevel > c.level) err('levels', `${name} requires level ${opt.minLevel}.`, SLOT.classOptions);
      for (const r of opt.requires) {
        if (!taken.includes(r)) err('levels', `${name} requires ${r}. Take it too or pick another.`, SLOT.classOptions);
      }
    }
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
