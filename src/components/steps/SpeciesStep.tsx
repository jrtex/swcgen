import { SPECIES } from '../../data';
import { hiddenTraits } from '../../data/overlay/species';
import { ABILITY_ABBR, type Ability } from '../../model/types';
import { speciesClassConflict } from '../../rules';
import { useCharacter } from '../../store/useCharacter';
import { useT } from '../../aliases/useT';
import { Badge } from '../shared/Badges';
import CardGrid from '../shared/CardGrid';
import Collapsible from '../shared/Collapsible';
import RichText from '../shared/RichText';
import { KV, Section, StepIntro, StepIssues, StepSlots } from './common';

const sorted = [...SPECIES].sort((a, b) => Number(b.enabled) - Number(a.enabled) || a.id.localeCompare(b.id));

export default function SpeciesStep() {
  const { d, setSpecies } = useCharacter();
  const t = useT();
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
          items={sorted.map((sp) => {
            const conflict = speciesClassConflict(sp, d.cls);
            return {
              id: sp.id,
              title: sp.id,
              disabled: !sp.enabled || (conflict !== null && sp.id !== s?.id),
              subtitle: (
                <>
                  {conflict && <div className="mb-1 text-warn">{t(conflict)}</div>}
                  {sp.enabled
                    ? asiSummary(sp.mechanics!.asiFixed, sp.mechanics!.asiVariants.length > 0)
                    : t(sp.raw.homeworld)}
                </>
              ),
              badge: !sp.enabled ? (
                <Badge>Coming soon</Badge>
              ) : sp.mechanics!.creatureType === 'droid' ? (
                <Badge tone="accent">Droid</Badge>
              ) : undefined,
            };
          })}
          selected={s?.id ?? null}
          onSelect={setSpecies}
        />
      </Section>
      {s && m && (
        <>
          <Section title={s.id}>
            <div className="mb-3 grid gap-1">
              <KV k="Size" v={m.size} />
              <KV k="Type" v={m.creatureType === 'droid' ? 'Droid' : 'Humanoid'} />
              <KV
                k="Speed"
                v={[`${m.speed} ft.`, m.climbSpeed && `climb ${m.climbSpeed} ft.`, m.swimSpeed && `swim ${m.swimSpeed} ft.`]
                  .filter(Boolean)
                  .join(', ')}
              />
              {m.darkvision && <KV k="Darkvision" v={`${m.darkvision} ft.`} />}
              {m.tremorsense && <KV k="Tremorsense" v={`${m.tremorsense} ft.`} />}
              {m.armor.length > 0 && <KV k="Armor" v={m.armor.join(', ')} />}
              {m.weapons.length > 0 && <KV k="Weapons" v={m.weapons.join(', ')} />}
              {m.innatePowers.length > 0 && (
                <KV k="Powers" v={m.innatePowers.map((p) => `${t(p.name)} (${p.usage}, ${p.ability.slice(0, 3).toUpperCase()})`).join(', ')} />
              )}
              {m.forbiddenCasters.length > 0 && (
                <KV k="Restriction" v={`Can't take ${m.forbiddenCasters.map((x) => x.toLowerCase()).join('/')}casting classes`} />
              )}
              <KV k="Languages" v={[...m.languages, ...(m.extraLanguages ? [`+${m.extraLanguages} of your choice`] : [])].join(', ')} />
              {s.raw.homeworld && <KV k="Homeworld" v={s.raw.homeworld} />}
            </div>
            <div className="space-y-2">
              {s.raw.traits
                .filter((tr) => !hiddenTraits(m).includes(tr.name) || tr.name === 'Ability Score Increase')
                .map((tr) => (
                  <Collapsible key={tr.name} title={tr.name} defaultOpen={tr.name === 'Ability Score Increase'}>
                    <RichText text={tr.description} />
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
