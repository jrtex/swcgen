import { CLASSES } from '../../data';
import { speciesClassConflict } from '../../rules';
import { useCharacter } from '../../store/useCharacter';
import { useT } from '../../aliases/useT';
import { Badge } from '../shared/Badges';
import CardGrid from '../shared/CardGrid';
import Collapsible from '../shared/Collapsible';
import RichText from '../shared/RichText';
import { KV, Section, StepIntro, StepIssues, StepSlots } from './common';

export default function ClassStep() {
  const { d, setClass } = useCharacter();
  const t = useT();
  const cls = d.cls;
  return (
    <div className="space-y-4">
      <StepIntro title="Choose a class">
        Your class determines hit points, saving throws, proficiencies and your level-1 features. Changing class clears
        class-specific choices, level-up choices and powers.
      </StepIntro>
      <StepIssues step="class" />
      <Section title="Class">
        <CardGrid
          label="Class"
          items={CLASSES.map((c) => {
            const conflict = speciesClassConflict(d.species, c);
            return {
            id: c.id,
            title: c.id,
            disabled: conflict !== null && c.id !== cls?.id,
            subtitle: (
              <>
                {conflict && <div className="mb-1 text-warn">{t(conflict)}</div>}
                {t(c.raw.summary)}
                <div className="mt-1 font-mono">
                  d{c.raw.hitDiceDieType} · {c.raw.primaryAbility}
                </div>
              </>
            ),
            badge:
              c.raw.casterType === 'Force' || c.raw.casterType === 'Tech' ? (
                <Badge tone="accent">{c.raw.casterType}</Badge>
              ) : undefined,
            };
          })}
          selected={cls?.id ?? null}
          onSelect={setClass}
        />
      </Section>
      {cls && (
        <>
          <Section title={cls.id}>
            <div className="mb-3 grid gap-1">
              <KV k="Hit points" v={cls.raw.hitPointsAtFirstLevel} />
              <KV k="Saving throws" v={cls.raw.savingThrows.join(', ')} />
              <KV k="Armor" v={cls.raw.armorProficiencies.join(', ')} />
              <KV k="Weapons" v={cls.raw.weaponProficiencies.join(', ')} />
              <KV k="Tools" v={cls.raw.toolProficiencies.join(', ')} />
              <KV k="Skills" v={cls.raw.skillChoices} />
              {cls.caster && (
                <KV
                  k={`${cls.caster.type} casting`}
                  v={`${cls.caster.powersKnown} powers known, ${cls.caster.points} + mod ${cls.caster.type.toLowerCase()} points`}
                />
              )}
            </div>
            <div className="label mb-2">Level 1 features</div>
            <div className="space-y-2">
              {cls.level1Features.map((f) => (
                <Collapsible key={f.name} title={f.name}>
                  <RichText text={f.text} />
                </Collapsible>
              ))}
            </div>
          </Section>
          <StepSlots step="class" />
        </>
      )}
    </div>
  );
}
