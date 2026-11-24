import { availableOptions, averageHp, casterFor, columnNumber } from '../../data';
import { MAX_LEVEL, MIN_LEVEL } from '../../model/character';
import { useState } from 'react';
import { SLOT, hpChoice, picks, proficiencyBonus, type ChoiceSlot } from '../../rules';
import { href } from '../../router';
import { useCharacter } from '../../store/useCharacter';
import { useT } from '../../aliases/useT';
import { Badge } from '../shared/Badges';
import Collapsible from '../shared/Collapsible';
import RichText from '../shared/RichText';
import SlotEditor from '../shared/SlotEditor';
import { Section, StepIntro, StepIssues } from './common';

function LevelPicker() {
  const { c, setLevel } = useCharacter();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className="btn" disabled={c.level <= MIN_LEVEL} onClick={() => setLevel(c.level - 1)} aria-label="Level down">
        −
      </button>
      <select
        className="input w-auto font-mono"
        value={c.level}
        onChange={(e) => setLevel(Number(e.target.value))}
        aria-label="Character level"
      >
        {Array.from({ length: MAX_LEVEL }, (_, i) => i + 1).map((n) => (
          <option key={n} value={n}>
            Level {n}
          </option>
        ))}
      </select>
      <button className="btn btn-primary" disabled={c.level >= MAX_LEVEL} onClick={() => setLevel(c.level + 1)}>
        Level up
      </button>
    </div>
  );
}

function HpEditor({ level }: { level: number }) {
  const { c, d, setChoice } = useCharacter();
  const die = d.hitDie!;
  const choice = hpChoice(c, level);
  const id = SLOT.levelHp(level);
  return (
    <div>
      <div className="label mb-2">Hit points</div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-1.5">
          <input
            type="radio"
            className="accent-[rgb(var(--accent))]"
            checked={choice.mode === 'average'}
            onChange={() => setChoice(id, [])}
          />
          Average ({averageHp(die)})
        </label>
        <label className="flex items-center gap-1.5">
          <input
            type="radio"
            className="accent-[rgb(var(--accent))]"
            checked={choice.mode === 'rolled'}
            onChange={() => setChoice(id, ['rolled'])}
          />
          Rolled 1d{die}:
        </label>
        <input
          type="number"
          className="input w-20 font-mono"
          min={1}
          max={die}
          disabled={choice.mode !== 'rolled'}
          value={choice.mode === 'rolled' ? (choice.value ?? '') : ''}
          aria-label={`Level ${level} hit die roll`}
          onChange={(e) => setChoice(id, ['rolled', e.target.value])}
        />
        <span className="text-xs text-muted">+ CON modifier</span>
      </div>
    </div>
  );
}

/** Reminders for pools that grow at this level but are edited on other steps. */
function PoolNotes({ level }: { level: number }) {
  const { c, d } = useCharacter();
  const t = useT();
  const cls = d.cls!;
  const notes: { text: string; step: 'powers' | 'class' | null }[] = [];
  const now = casterFor(cls, d.archetype, level);
  const before = casterFor(cls, d.archetype, level - 1);
  if (now && now.powersKnown > (before?.powersKnown ?? 0)) {
    notes.push({
      text: `${now.type} powers known: ${before?.powersKnown ?? 0} → ${now.powersKnown}${
        now.maxPowerLevel > (before?.maxPowerLevel ?? 0) ? ` (max power level ${now.maxPowerLevel})` : ''
      }`,
      step: 'powers',
    });
  }
  const list = cls.mechanics.optionList;
  if (list) {
    const oNow = columnNumber(cls, d.archetype, level, list.column);
    const oBefore = columnNumber(cls, d.archetype, level - 1, list.column);
    if (oNow > oBefore && availableOptions(cls, d.archetype).length) notes.push({ text: `${list.heading} known: ${oBefore} → ${oNow} (choose above)`, step: null });
  }
  const mNow = columnNumber(cls, d.archetype, level, 'Maneuvers Known');
  const mBefore = columnNumber(cls, d.archetype, level - 1, 'Maneuvers Known');
  if (mNow > mBefore) notes.push({ text: `Maneuvers known: ${mBefore} → ${mNow}`, step: 'class' });
  if (proficiencyBonus(level) > proficiencyBonus(level - 1)) {
    notes.push({ text: `Proficiency bonus: +${proficiencyBonus(level)}`, step: null });
  }
  if (!notes.length) return null;
  return (
    <ul className="space-y-1 text-sm">
      {notes.map((n) => (
        <li key={n.text}>
          {t(n.text)}
          {n.step && (
            <>
              {' · '}
              <a className="text-accent hover:underline" href={href.build(c.id, n.step)}>
                choose on the {n.step === 'powers' ? 'Powers' : 'Class'} step
              </a>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

function LevelSection({ level, slots }: { level: number; slots: ChoiceSlot[] }) {
  const { c, d, issues } = useCharacter();
  const t = useT();
  const cls = d.cls!;
  const features = [
    ...cls.features.filter((f) => f.levels.includes(level)),
    ...(d.archetype?.features.filter((f) => f.levels.includes(level)).map((f) => ({ ...f, name: `${f.name} (${d.archetype!.id})` })) ?? []),
  ];
  const errors = issues.filter((i) => i.severity === 'error' && i.slotId?.startsWith(SLOT.level(level))).length;
  return (
    <Collapsible
      title={
        <span>
          Level {level}
          <span className="ml-2 text-xs font-normal text-muted">{t(features.map((f) => f.name).join(', '))}</span>
        </span>
      }
      defaultOpen={level === c.level}
      right={errors ? <Badge tone="warn">{errors} to do</Badge> : <Badge tone="ok">✓</Badge>}
    >
      <div className="space-y-5 pt-3">
        {features.length > 0 && (
          <div className="space-y-2">
            <div className="label">Features</div>
            {features.map((f) => (
              <Collapsible key={f.name} title={f.levels[0] === level ? f.name : `${f.name} (improves)`}>
                <RichText text={f.text} />
              </Collapsible>
            ))}
          </div>
        )}
        <PoolNotes level={level} />
        <HpEditor level={level} />
        {slots.map((s) => (
          <SlotEditor key={s.id} slot={s} />
        ))}
      </div>
    </Collapsible>
  );
}

/** The class option pool (Strategies, Exploits, ...) and the sub-choices of each option taken. */
function ClassOptions({ slot }: { slot: ChoiceSlot }) {
  const { c, d, setChoice } = useCharacter();
  const t = useT();
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const options = availableOptions(d.cls!, d.archetype);
  const values = picks(c, slot.id);
  const full = values.length >= slot.count;
  const countOf = (n: string) => values.filter((v) => v === n).length;
  const add = (n: string) => setChoice(slot.id, [...values, n]);
  const removeOne = (n: string) => {
    const i = values.lastIndexOf(n);
    setChoice(slot.id, values.filter((_, j) => j !== i));
  };
  // Hide options whose level or option prerequisites aren't met (unless already taken).
  const shown = options.filter(
    (o) =>
      (countOf(o.name) > 0 || (o.minLevel <= c.level && o.requires.every((r) => values.includes(r)))) &&
      (!q || t(o.name).toLowerCase().includes(q.toLowerCase()) || t(o.text).toLowerCase().includes(q.toLowerCase())),
  );
  const hidden = options.length - options.filter((o) => o.minLevel <= c.level).length;
  const subSlots = d.slots.filter((s) => s.parent);
  const parents = [...new Set(subSlots.map((s) => s.parent!))];
  return (
    <Section
      title={`${slot.label} ${values.length}/${slot.count}`}
      right={<Badge tone={values.length === slot.count ? 'ok' : 'accent'}>{values.length === slot.count ? 'Done' : `${slot.count - values.length} to choose`}</Badge>}
    >
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <input className="input max-w-xs" placeholder={t(`Search ${slot.label.toLowerCase()}…`)} value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="ml-auto text-xs text-muted">
          {hidden > 0 && `${hidden} need a higher level · `}
          {shown.length} shown
        </span>
      </div>
      <ul className="max-h-[32rem] divide-y divide-line overflow-y-auto rounded-md border border-line">
        {shown.map((o) => {
          const n = countOf(o.name);
          const repeatable = slot.repeatable?.includes(o.name);
          const isOpen = open === o.name;
          return (
            <li key={o.name} className={n ? 'bg-accent/10' : ''}>
              <div className="flex items-start gap-2 px-3 py-2">
                {repeatable ? (
                  <span className="flex items-center gap-1">
                    <button className="btn px-2 py-0.5" disabled={!n} onClick={() => removeOne(o.name)} aria-label={t(`Remove one ${o.name}`)}>
                      −
                    </button>
                    <span className="w-4 text-center font-mono text-sm">{n}</span>
                    <button className="btn px-2 py-0.5" disabled={full} onClick={() => add(o.name)} aria-label={t(`Take ${o.name}`)}>
                      +
                    </button>
                  </span>
                ) : (
                  <input
                    type="checkbox"
                    className="mt-1 accent-[rgb(var(--accent))]"
                    checked={n > 0}
                    disabled={!n && full}
                    onChange={() => (n ? removeOne(o.name) : add(o.name))}
                    aria-label={t(o.name)}
                  />
                )}
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpen(isOpen ? null : o.name)}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`font-medium ${n ? 'text-accent' : ''}`}>{t(o.name)}</span>
                    {o.prerequisite && <Badge tone="muted">Prereq: {o.prerequisite}</Badge>}
                    {repeatable && <Badge tone="muted">Repeatable</Badge>}
                  </div>
                </button>
              </div>
              {isOpen && <RichText text={o.text} className="px-9 pb-3" />}
            </li>
          );
        })}
      </ul>
      {parents.length > 0 && (
        <div className="mt-4 space-y-3">
          {parents.map((p) => {
            const [name, k] = p.split('#');
            return (
              <div key={p} className="rounded-md border border-line p-3">
                <div className="mb-3 font-medium">
                  {t(name)}
                  {Number(k) > 1 || countOf(name) > 1 ? ` (${k})` : ''}
                </div>
                <div className="space-y-4">
                  {subSlots
                    .filter((s) => s.parent === p)
                    .map((s) => (
                      <SlotEditor key={s.id} slot={s} />
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Section>
  );
}

export default function LevelsStep() {
  const { c, d } = useCharacter();
  if (!d.cls) {
    return (
      <div className="space-y-4">
        <StepIntro title="Levels" />
        <div className="panel p-4 text-sm text-muted">Choose a class first.</div>
      </div>
    );
  }
  const levels = Array.from({ length: c.level - 1 }, (_, i) => c.level - i);
  return (
    <div className="space-y-4">
      <StepIntro title="Levels">
        Raise your level to gain {d.cls.id} features. Each level after 1st adds hit points (average or your roll) and may
        ask you to choose something. If you lower your level, choices above it are kept and come back when you level up
        again.
      </StepIntro>
      <StepIssues step="levels" />
      {d.slots
        .filter((s) => s.kind === 'classOption')
        .map((s) => (
          <ClassOptions key={s.id} slot={s} />
        ))}
      <Section title={`${d.cls.id} ${c.level}`} right={<LevelPicker />}>
        {levels.length === 0 ? (
          <p className="text-sm text-muted">You're level 1. Level up to see what your next level brings.</p>
        ) : (
          <div className="space-y-2">
            {levels.map((n) => (
              <LevelSection key={n} level={n} slots={d.slots.filter((s) => s.step === 'levels' && s.level === n)} />
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}
