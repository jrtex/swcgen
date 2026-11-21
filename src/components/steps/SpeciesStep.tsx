import { SPECIES } from '../../data';
import { hiddenTraits } from '../../data/overlay/species';
import { ABILITY_ABBR, type Ability } from '../../model/types';
import { useCharacter } from '../../store/useCharacter';
import { Badge } from '../shared/Badges';
import CardGrid from '../shared/CardGrid';
import Collapsible from '../shared/Collapsible';
import RichText from '../shared/RichText';
import { KV, Section, StepIntro, StepIssues, StepSlots } from './common';

const sorted = [...SPECIES].sort((a, b) => Number(b.enabled) - Number(a.enabled) || a.id.localeCompare(b.id));

export default function SpeciesStep() {
  const { d, setSpecies } = useCharacter();
  const s = d.species;
  const m = s?.mechanics;
  return (
    <div className="space-y-4">
      <StepIntro title="Choose a species">
        Your species sets your ability score increases, speed, languages and innate traits. More species are coming soon.
      </StepIntro>
      <StepIssues step="species" />
      <Section title="Species">
        <CardGrid
          label="Species"
          items={sorted.map((sp) => ({
            id: sp.id,
            title: sp.id,
            disabled: !sp.enabled,
            subtitle: sp.enabled
              ? asiSummary(sp.mechanics!.asiFixed, sp.mechanics!.asiVariants.length > 0)
              : sp.raw.homeworld ?? undefined,
            badge: sp.enabled ? undefined : <Badge>Coming soon</Badge>,
          }))}
          selected={s?.id ?? null}
          onSelect={setSpecies}
        />
      </Section>
      {s && m && (
        <>
          <Section title={s.id}>
            <div className="mb-3 grid gap-1">
              <KV k="Size" v={m.size} />
              <KV k="Speed" v={`${m.speed} ft.${m.climbSpeed ? `, climb ${m.climbSpeed} ft.` : ''}`} />
              {m.darkvision && <KV k="Darkvision" v={`${m.darkvision} ft.`} />}
              <KV k="Languages" v={[...m.languages, ...(m.extraLanguages ? [`+${m.extraLanguages} of your choice`] : [])].join(', ')} />
              {s.raw.homeworld && <KV k="Homeworld" v={s.raw.homeworld} />}
            </div>
            <div className="space-y-2">
              {s.raw.traits
                .filter((t) => !hiddenTraits(m).includes(t.name) || t.name === 'Ability Score Increase')
                .map((t) => (
                  <Collapsible key={t.name} title={t.name} defaultOpen={t.name === 'Ability Score Increase'}>
                    <RichText text={t.description} />
                  </Collapsible>
                ))}
            </div>
          </Section>
          <StepSlots step="species" />
        </>
      )}
    </div>
  );
}

function asiSummary(fixed: Partial<Record<Ability, number>>, hasChoice: boolean) {
  const parts = Object.entries(fixed).map(([a, n]) => `${ABILITY_ABBR[a as Ability]} +${n}`);
  if (hasChoice) parts.push('choice');
  return parts.join(', ');
}
