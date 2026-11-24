import { STEPS, type StepId } from '../../rules';
import { href } from '../../router';
import { useCharacter } from '../../store/useCharacter';
import { useT } from '../../aliases/useT';

export default function StepBar({ current }: { current: StepId }) {
  const { c, byStep, d } = useCharacter();
  const t = useT();
  return (
    <nav aria-label="Builder steps" className="no-print -mx-4 overflow-x-auto px-4">
      <ol className="flex min-w-max gap-1">
        {STEPS.map((s, i) => {
          const errors = byStep[s.id].filter((x) => x.severity === 'error').length;
          const na = s.id === 'powers' && d.cls && !d.casting;
          const active = s.id === current;
          return (
            <li key={s.id}>
              <a
                href={href.build(c.id, s.id)}
                aria-current={active ? 'step' : undefined}
                className={`flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition ${
                  active ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-panel hover:border-accent'
                } ${na ? 'opacity-50' : ''}`}
              >
                <span className="font-mono text-xs text-muted">{String(i + 1).padStart(2, '0')}</span>
                {t(s.label)}
                {errors > 0 ? (
                  <span className="h-2 w-2 rounded-full bg-warn" title={`${errors} item(s) need attention`} aria-label="needs attention" />
                ) : (
                  <span className="text-xs text-ok" aria-label="complete">✓</span>
                )}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
