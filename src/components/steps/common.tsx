import { Children, type ReactNode } from 'react';
import type { StepId } from '../../rules';
import { useCharacter } from '../../store/useCharacter';
import SlotEditor from '../shared/SlotEditor';
import { IssueList } from '../shared/Badges';
import { useT } from '../../aliases/useT';

const tNode = (t: (s: string) => string, n: ReactNode) => (typeof n === 'string' ? t(n) : n);

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  const t = useT();
  return (
    <section className="panel p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="h-section">{t(title)}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

export function StepIntro({ title, children }: { title: string; children?: ReactNode }) {
  const t = useT();
  const body = Children.map(children, (n) => tNode(t, n));
  return (
    <div>
      <h1 className="text-2xl font-semibold">{t(title)}</h1>
      {children && <p className="mt-1 max-w-3xl text-sm text-muted">{body}</p>}
    </div>
  );
}

export function StepSlots({ step, title = 'Your choices' }: { step: StepId; title?: string }) {
  const { d } = useCharacter();
  const slots = d.slots.filter((s) => s.step === step && s.kind !== 'power');
  if (!slots.length) return null;
  return (
    <Section title={title}>
      <div className="space-y-5">
        {slots.map((s) => (
          <SlotEditor key={s.id} slot={s} />
        ))}
      </div>
    </Section>
  );
}

export function StepIssues({ step }: { step: StepId }) {
  const { byStep } = useCharacter();
  return <IssueList issues={byStep[step]} />;
}

export function KV({ k, v }: { k: string; v: ReactNode }) {
  const t = useT();
  return (
    <div className="flex gap-2 text-sm">
      <span className="label w-28 shrink-0 pt-0.5">{t(k)}</span>
      <span>{tNode(t, v)}</span>
    </div>
  );
}
