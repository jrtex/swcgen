import type { ReactNode } from 'react';
import type { StepId } from '../../rules';
import { useCharacter } from '../../store/useCharacter';
import SlotEditor from '../shared/SlotEditor';
import { IssueList } from '../shared/Badges';

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="panel p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="h-section">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

export function StepIntro({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div>
      <h1 className="text-2xl font-semibold">{title}</h1>
      {children && <p className="mt-1 max-w-3xl text-sm text-muted">{children}</p>}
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
  return (
    <div className="flex gap-2 text-sm">
      <span className="label w-28 shrink-0 pt-0.5">{k}</span>
      <span>{v}</span>
    </div>
  );
}
