import { averageHp, casterAt, levelColumn } from '../../data';
import { MAX_LEVEL, MIN_LEVEL } from '../../model/character';
import { SLOT, hpChoice, proficiencyBonus, type ChoiceSlot } from '../../rules';
import { href } from '../../router';
import { useCharacter } from '../../store/useCharacter';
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
  const cls = d.cls!;
  const notes: { text: string; step: 'powers' | 'class' }[] = [];
  const now = casterAt(cls.raw, level);
  const before = casterAt(cls.raw, level - 1);
  if (now && now.powersKnown > (before?.powersKnown ?? 0)) {
    notes.push({
      text: `${now.type} powers known: ${before?.powersKnown ?? 0} → ${now.powersKnown}${
        now.maxPowerLevel > (before?.maxPowerLevel ?? 0) ? ` (max power level ${now.maxPowerLevel})` : ''
      }`,
      step: 'powers',
    });
  }
  const mNow = levelColumn(cls.raw, level, 'Maneuvers Known');
  const mBefore = levelColumn(cls.raw, level - 1, 'Maneuvers Known');
  if (mNow > mBefore) notes.push({ text: `Maneuvers known: ${mBefore} → ${mNow}`, step: 'class' });
  if (proficiencyBonus(level) > proficiencyBonus(level - 1)) {
    notes.push({ text: `Proficiency bonus: +${proficiencyBonus(level)}`, step: 'class' });
  }
  if (!notes.length) return null;
  return (
    <ul className="space-y-1 text-sm">
      {notes.map((n) => (
        <li key={n.text}>
          {n.text}
          {!n.text.startsWith('Proficiency') && (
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
  const cls = d.cls!;
  const features = cls.features.filter((f) => f.levels.includes(level));
  const errors = issues.filter((i) => i.severity === 'error' && i.slotId?.startsWith(SLOT.level(level))).length;
  return (
    <Collapsible
      title={
        <span>
          Level {level}
          <span className="ml-2 text-xs font-normal text-muted">{features.map((f) => f.name).join(', ')}</span>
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
