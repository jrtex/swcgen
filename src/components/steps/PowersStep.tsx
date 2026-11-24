import { useState } from 'react';
import { POWERS } from '../../data';
import type { ForceAlignment } from '../../model/types';
import { SLOT, picks } from '../../rules';
import { useCharacter } from '../../store/useCharacter';
import { useT } from '../../aliases/useT';
import { Badge } from '../shared/Badges';
import ExpandedToggle from '../shared/ExpandedToggle';
import { RichOptionList, slotToggle, useIncludeExpanded } from '../shared/SlotEditor';
import { Section, StepIntro, StepIssues } from './common';

const ALIGN_TONE: Record<ForceAlignment, 'accent' | 'warn' | 'muted' | 'ok'> = {
  Light: 'accent',
  Dark: 'warn',
  Universal: 'ok',
  None: 'muted',
};

export default function PowersStep() {
  const { c, d, setChoice } = useCharacter();
  const t = useT();
  const includeExpanded = useIncludeExpanded();
  const [level, setLevel] = useState<string>('all');
  const [align, setAlign] = useState<'all' | ForceAlignment>('all');
  const slot = d.slots.find((s) => s.id === SLOT.powers);
  const innate = new Set(d.speciesPowers.map((sp) => sp.power.name));
  const speciesNote = d.speciesPowers.length > 0 && (
    <div className="panel p-4 text-sm">
      <div className="label mb-1">Known from your species</div>
      {d.speciesPowers.map((sp) => (
        <div key={sp.power.name}>
          <span className="font-medium text-accent">{t(sp.power.name)}</span>{' '}
          <span className="text-muted">
            ({t(sp.power.powerType)}, {sp.usage}, uses {sp.ability}). Doesn't count toward powers known.
          </span>
        </div>
      ))}
    </div>
  );

  if (!d.cls) {
    return (
      <div className="space-y-4">
        <StepIntro title="Powers" />
        <div className="panel p-4 text-sm text-muted">Choose a class first.</div>
      </div>
    );
  }
  if (!slot || !d.casting) {
    return (
      <div className="space-y-4">
        <StepIntro title="Powers" />
        <div className="panel p-4 text-sm text-muted">
          {t(`${d.cls.id}s don't learn force or tech powers at level ${c.level}. Nothing to choose here.`)}
        </div>
        {speciesNote}
      </div>
    );
  }

  const selected = picks(c, SLOT.powers);
  const chosen = new Set(selected);
  const type = d.casting.type;
  const options = POWERS.filter(
    (p) =>
      slot.options!.includes(p.name) &&
      (!innate.has(p.name) || chosen.has(p.name)) &&
      (includeExpanded || p.contentType === 'Core' || chosen.has(p.name)) &&
      (level === 'all' || String(p.level) === level) &&
      (align === 'all' || p.forceAlignment === align),
  )
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
    .map((p) => {
      const missingPrereq = p.prerequisite && !chosen.has(p.prerequisite) && !innate.has(p.prerequisite);
      return {
        id: p.name,
        title: p.name,
        meta: `${p.level === 0 ? 'At-will' : `Level ${p.level}`} · ${p.castingPeriodText} · ${p.range} · ${p.duration}${
          p.concentration ? ' (concentration)' : ''
        }`,
        body: p.description,
        badges: [
          ...(type === 'Force' ? [{ text: p.forceAlignment, tone: ALIGN_TONE[p.forceAlignment] }] : []),
          ...(p.prerequisite
            ? [{ text: `Req: ${p.prerequisite}`, tone: missingPrereq ? ('warn' as const) : ('ok' as const), title: 'Prerequisite power' }]
            : []),
          ...(p.contentType !== 'Core' ? [{ text: 'EC', tone: 'muted' as const }] : []),
        ],
      };
    });

  const remaining = slot.count - selected.length;

  return (
    <div className="space-y-4">
      <StepIntro title={`${type} powers`}>
        As a level-{c.level} {d.cls.id} you know {slot.count} {type.toLowerCase()} powers of level{' '}
        {d.casting.maxPowerLevel} or lower (at-will powers count). You may learn a power at the same time as its
        prerequisite. When you level up you can also swap powers you know.
        {type === 'Force' && ' Light powers use Wisdom, dark powers use Charisma, and universal powers use either.'}
      </StepIntro>
      <StepIssues step="powers" />
      {speciesNote}
      <Section
        title={`Powers known ${selected.length}/${slot.count}`}
        right={<ExpandedToggle />}
      >
        {selected.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {selected.map((n) => (
              <button
                key={n}
                className="chip chip-on"
                onClick={() => setChoice(SLOT.powers, selected.filter((x) => x !== n))}
                title="Remove"
              >
                {t(n)} ✕
              </button>
            ))}
            {remaining > 0 && <Badge tone="accent">{remaining} left</Badge>}
          </div>
        )}
        <RichOptionList
          options={options}
          selected={selected}
          max={slot.count}
          onToggle={(id) => setChoice(SLOT.powers, slotToggle(selected, id, slot.count))}
          searchPlaceholder="Search powers…"
          extraFilters={
            <>
              <select className="input w-auto" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Power level">
                <option value="all">All levels</option>
                <option value="0">At-will</option>
                {Array.from({ length: d.casting.maxPowerLevel }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={String(n)}>
                    Level {n}
                  </option>
                ))}
              </select>
              {type === 'Force' && (
                <select className="input w-auto" value={align} onChange={(e) => setAlign(e.target.value as typeof align)} aria-label={t('Alignment')}>
                  <option value="all">All alignments</option>
                  <option value="Light">Light</option>
                  <option value="Dark">Dark</option>
                  <option value="Universal">Universal</option>
                </select>
              )}
            </>
          }
        />
      </Section>
    </div>
  );
}
