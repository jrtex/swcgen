import { ABILITIES, ABILITY_ABBR } from '../../model/types';
import { BASE_SCORE_MAX, BASE_SCORE_MIN, fmtMod } from '../../rules';
import { useCharacter } from '../../store/useCharacter';
import { Badge } from '../shared/Badges';
import { Section, StepIntro, StepIssues } from './common';

export default function AbilitiesStep() {
  const { c, d, setScore } = useCharacter();
  const saves = new Set(d.cls?.raw.savingThrows ?? []);
  return (
    <div className="space-y-4">
      <StepIntro title="Ability scores">
        Enter your base scores ({BASE_SCORE_MIN}–{BASE_SCORE_MAX}) from whatever method your table uses. Species and feat
        increases are added automatically.
      </StepIntro>
      <StepIssues step="abilities" />
      <Section title="Scores">
        {d.cls && (
          <p className="mb-3 text-sm text-muted">
            {d.cls.id} primary ability: <span className="text-accent">{d.cls.raw.primaryAbility}</span>
          </p>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {ABILITIES.map((a) => {
            const line = d.abilities[a];
            const v = c.baseScores[a];
            const bad = v !== null && (v < BASE_SCORE_MIN || v > BASE_SCORE_MAX);
            return (
              <div key={a} className="rounded-lg border border-line bg-panel2/40 p-3 text-center">
                <label htmlFor={`score-${a}`} className="label block">
                  {a}
                </label>
                <input
                  id={`score-${a}`}
                  type="number"
                  inputMode="numeric"
                  min={BASE_SCORE_MIN}
                  max={BASE_SCORE_MAX}
                  className={`input mt-2 text-center font-mono text-xl ${bad ? 'border-warn' : ''}`}
                  value={v ?? ''}
                  onChange={(e) => {
                    const n = e.target.value === '' ? null : Math.trunc(Number(e.target.value));
                    setScore(a, n === null || Number.isNaN(n) ? null : n);
                  }}
                />
                <div className="mt-2 text-xs text-muted">
                  {line.bonus ? `+${line.bonus} bonus` : 'no bonus'}
                </div>
                <div className="mt-1 font-mono">
                  <span className="text-lg">{line.total ?? '—'}</span>{' '}
                  <span className="text-accent">{line.total === null ? '' : `(${fmtMod(line.mod)})`}</span>
                </div>
                <div className="mt-1 h-4">{saves.has(a) && <Badge tone="accent">{ABILITY_ABBR[a]} save</Badge>}</div>
              </div>
            );
          })}
        </div>
      </Section>
    </div>
  );
}
