import { useMemo, useState } from 'react';
import { FEATS } from '../../data';
import { featPrereqProblem } from '../../rules';
import { useCharacter } from '../../store/useCharacter';
import { useT } from '../../aliases/useT';
import { useIncludeExpanded, RichOptionList } from '../shared/SlotEditor';
import ExpandedToggle from '../shared/ExpandedToggle';
import { Section, StepIntro, StepIssues, StepSlots } from './common';

export default function FeatStep() {
  const { d, setFeat } = useCharacter();
  const t = useT();
  const includeExpanded = useIncludeExpanded();
  const [suggestedOnly, setSuggestedOnly] = useState(false);
  const suggested = useMemo(
    () => new Map((d.background?.raw.featOptions ?? []).map((f) => [f.name ?? '', f.roll])),
    [d.background],
  );

  const options = FEATS.filter(
    (f) =>
      (includeExpanded || f.raw.contentType === 'Core' || f.id === d.feat?.id) &&
      (!suggestedOnly || suggested.has(f.id) || f.id === d.feat?.id),
  )
    .sort((a, b) => Number(suggested.has(b.id)) - Number(suggested.has(a.id)) || (suggested.get(a.id) ?? 0) - (suggested.get(b.id) ?? 0))
    .map((f) => {
      const problem = featPrereqProblem(f.raw.prerequisite, d);
      return {
        id: f.id,
        title: f.id,
        body: f.raw.text,
        meta: f.raw.prerequisite ? `Prerequisite: ${f.raw.prerequisite}` : undefined,
        badges: [
          ...(suggested.has(f.id) ? [{ text: `${d.background!.id} d8: ${suggested.get(f.id)}`, tone: 'accent' as const }] : []),
          ...(problem ? [{ text: 'Prereq', tone: 'warn' as const, title: problem }] : []),
          ...(f.asiOptions ? [{ text: '+1 ASI', tone: 'muted' as const }] : []),
          ...(f.raw.contentType !== 'Core' ? [{ text: 'EC', tone: 'muted' as const }] : []),
        ],
      };
    });

  const roll = () => {
    const opts = d.background?.raw.featOptions ?? [];
    if (!opts.length) return;
    const pick = opts[Math.floor(Math.random() * opts.length)];
    if (pick.name) setFeat(pick.name);
  };

  return (
    <div className="space-y-4">
      <StepIntro title="Choose a feat">
        At level 1 you gain one feat. Your background suggests eight (roll a d8 or pick one), but any feat is allowed with
        GM approval. Prerequisites are flagged, not enforced.
      </StepIntro>
      <StepIssues step="feat" />
      <Section
        title="Feats"
        right={
          <div className="flex flex-wrap items-center gap-3">
            <ExpandedToggle />
            {d.background && (
              <button className="btn" onClick={roll}>
                🎲 Roll d8 ({t(d.background.id)})
              </button>
            )}
          </div>
        }
      >
        <RichOptionList
          options={options}
          selected={d.feat ? [d.feat.id] : []}
          max={1}
          onToggle={(id) => setFeat(d.feat?.id === id ? null : id)}
          searchPlaceholder="Search feats…"
          extraFilters={
            d.background && (
              <label className="flex items-center gap-2 text-sm text-muted">
                <input
                  type="checkbox"
                  className="accent-[rgb(var(--accent))]"
                  checked={suggestedOnly}
                  onChange={(e) => setSuggestedOnly(e.target.checked)}
                />
                Background suggestions only
              </label>
            )
          }
        />
      </Section>
      <StepSlots step="feat" title={d.feat ? `${d.feat.id} choices` : 'Your choices'} />
    </div>
  );
}
