import type { ReactNode } from 'react';
import type { CharacterDetails } from '../../model/character';
import { useCharacter } from '../../store/useCharacter';
import { useT } from '../../aliases/useT';
import Collapsible from '../shared/Collapsible';
import RichText from '../shared/RichText';
import { Section, StepIntro, StepIssues } from './common';

function Field({
  k,
  label,
  hint,
  multiline,
  placeholder,
}: {
  k: keyof CharacterDetails;
  label: string;
  hint?: ReactNode;
  multiline?: boolean;
  placeholder?: string;
}) {
  const { c, setDetail } = useCharacter();
  const t = useT();
  const id = `detail-${k}`;
  return (
    <div>
      <label htmlFor={id} className="label mb-1 block">
        {t(label)}
      </label>
      {multiline ? (
        <textarea id={id} className="input min-h-[5rem]" value={c.details[k]} placeholder={placeholder} onChange={(e) => setDetail(k, e.target.value)} />
      ) : (
        <input id={id} className="input" value={c.details[k]} placeholder={placeholder} onChange={(e) => setDetail(k, e.target.value)} />
      )}
      {hint && <div className="mt-1 text-xs text-muted">{typeof hint === 'string' ? t(hint) : hint}</div>}
    </div>
  );
}

function RollTable({ title, rows }: { title: string; rows: { roll: number; name: string | null; description: string | null }[] }) {
  const t = useT();
  if (!rows?.length) return null;
  return (
    <Collapsible title={title}>
      <ol className="mt-2 space-y-1 text-sm">
        {rows.map((r) => (
          <li key={r.roll} className="flex gap-2">
            <span className="w-5 shrink-0 font-mono text-muted">{r.roll}</span>
            <span>
              {r.name && <strong>{t(r.name)}. </strong>}
              {t(r.description)}
            </span>
          </li>
        ))}
      </ol>
    </Collapsible>
  );
}

export default function DetailsStep() {
  const { d } = useCharacter();
  const t = useT();
  const sp = d.species?.raw;
  const bg = d.background?.raw;
  return (
    <div className="space-y-4">
      <StepIntro title="Details">Name your character and describe who they are. Everything here is free text.</StepIntro>
      <StepIssues step="details" />
      <Section title="Identity">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field k="name" label="Name" placeholder="e.g. Kara Venn" />
          <Field k="alignment" label="Alignment" placeholder="e.g. Neutral Good" />
        </div>
      </Section>

      <Section title="Personality">
        <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
          <div className="grid gap-4">
            <Field k="personalityTraits" label="Personality traits" multiline />
            <Field k="ideal" label="Ideal" />
            <Field k="bond" label="Bond" />
            <Field k="flaw" label="Flaw" />
          </div>
          {bg && (
            <div className="space-y-2">
              <div className="label">{t(bg.name)} suggestions</div>
              {bg.suggestedCharacteristics && <RichText text={bg.suggestedCharacteristics} className="text-muted" />}
              <RollTable title="Personality traits (d8)" rows={bg.personalityTraitOptions} />
              <RollTable title="Ideals (d6)" rows={bg.idealOptions} />
              <RollTable title="Bonds (d6)" rows={bg.bondOptions} />
              <RollTable title="Flaws (d6)" rows={bg.flawOptions} />
            </div>
          )}
        </div>
      </Section>

      <Section title="Appearance">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field k="age" label="Age" hint={sp?.traits.find((t) => t.name === 'Age')?.description} />
          <Field
            k="height"
            label="Height"
            hint={sp?.heightAverage ? `Base ${sp.heightAverage}, ${sp.heightRollMod ?? ''}` : undefined}
          />
          <Field
            k="weight"
            label="Weight"
            hint={sp?.weightAverage ? `Base ${sp.weightAverage}, ${sp.weightRollMod ?? ''}` : undefined}
          />
          <Field k="skin" label="Skin" hint={sp?.skinColorOptions ?? undefined} />
          <Field k="hair" label="Hair" hint={sp?.hairColorOptions ?? undefined} />
          <Field k="eyes" label="Eyes" hint={sp?.eyeColorOptions ?? undefined} />
        </div>
        {sp?.distinctions && <p className="mt-3 text-xs text-muted">Distinctions: {t(sp.distinctions)}</p>}
      </Section>

      <Section title="Backstory">
        <Field k="backstory" label="Backstory & notes" multiline />
      </Section>
    </div>
  );
}
