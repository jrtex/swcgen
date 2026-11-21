import { BACKGROUNDS } from '../../data';
import { useCharacter } from '../../store/useCharacter';
import CardGrid from '../shared/CardGrid';
import Collapsible from '../shared/Collapsible';
import RichText from '../shared/RichText';
import { KV, Section, StepIntro, StepIssues, StepSlots } from './common';

export default function BackgroundStep() {
  const { d, setBackground } = useCharacter();
  const bg = d.background;
  return (
    <div className="space-y-4">
      <StepIntro title="Choose a background">
        Your background describes where you came from. It grants skills, tools or languages, a feature, and a feat
        (chosen on the next step).
      </StepIntro>
      <StepIssues step="background" />
      <Section title="Background">
        <CardGrid
          label="Background"
          items={BACKGROUNDS.map((b) => ({
            id: b.id,
            title: b.id,
            disabled: !b.enabled,
            subtitle: b.skillChoice?.from.join(', '),
          }))}
          selected={bg?.id ?? null}
          onSelect={setBackground}
        />
      </Section>
      {bg && (
        <>
          <Section title={bg.id}>
            <div className="mb-3 grid gap-1">
              <KV k="Skills" v={bg.raw.skillProficiencies} />
              <KV k="Tools" v={bg.raw.toolProficiencies ?? 'None'} />
              <KV k="Languages" v={bg.raw.languages ?? 'None'} />
            </div>
            <div className="space-y-2">
              <Collapsible title={`Feature: ${bg.raw.featureName}`} defaultOpen>
                <RichText text={bg.raw.featureText} />
              </Collapsible>
              <Collapsible title="About this background">
                <RichText text={bg.raw.flavorText} />
              </Collapsible>
            </div>
          </Section>
          <StepSlots step="background" />
        </>
      )}
    </div>
  );
}
