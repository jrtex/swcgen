import { useMemo, useState } from 'react';
import { FEATS, FIGHTING_STYLES, KNOWN_LANGUAGES, MANEUVERS } from '../../data';
import { useStore } from '../../store';
import { checkFeatPrereq, picks, type ChoiceSlot } from '../../rules';
import { useCharacter } from '../../store/useCharacter';
import { Badge } from './Badges';
import RichText from './RichText';
import { useT } from '../../aliases/useT';

/** Values used by *other* slots that this slot must not repeat. */
function useTaken(slot: ChoiceSlot): Set<string> {
  const { c, d } = useCharacter();
  return useMemo(() => {
    const taken = new Set<string>();
    if (slot.distinctGroup) {
      for (const s of d.slots) {
        if (s.id !== slot.id && s.distinctGroup === slot.distinctGroup) picks(c, s.id).forEach((v) => taken.add(v));
      }
    }
    if (slot.kind === 'skill') {
      // Skills already granted by a fixed source (species/background), not by this slot or the feat.
      const mine = new Set(picks(c, slot.id));
      for (const sk of d.skills) {
        if (sk.proficient && !mine.has(sk.name) && !sk.sources.every((src) => src === d.feat?.id)) taken.add(sk.name);
      }
    }
    return taken;
  }, [c, d, slot]);
}

function SlotHeader({ slot, n }: { slot: ChoiceSlot; n: number }) {
  const t = useT();
  const done = n === slot.count;
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <span className="label">{t(slot.label)}</span>
      <Badge tone={done ? 'ok' : n > slot.count ? 'warn' : 'accent'}>
        {n}/{slot.count}
      </Badge>
    </div>
  );
}

function toggle(values: string[], v: string, max: number): string[] {
  if (values.includes(v)) return values.filter((x) => x !== v);
  if (max === 1) return [v];
  return values.length >= max ? values : [...values, v];
}

export function ChipSlot({ slot }: { slot: ChoiceSlot }) {
  const { c, setChoice } = useCharacter();
  const values = picks(c, slot.id);
  const taken = useTaken(slot);
  const t = useT();
  return (
    <div>
      <SlotHeader slot={slot} n={values.length} />
      <div className="flex flex-wrap gap-1.5">
        {slot.options!.map((o) => {
          const on = values.includes(o);
          const blocked = !on && (taken.has(o) || (slot.count > 1 && values.length >= slot.count));
          return (
            <button
              key={o}
              type="button"
              className={`chip ${on ? 'chip-on' : ''}`}
              disabled={blocked}
              aria-pressed={on}
              title={taken.has(o) ? 'Already granted or chosen elsewhere' : undefined}
              onClick={() => setChoice(slot.id, toggle(values, o, slot.count))}
            >
              {t(slot.optionLabels?.[o] ?? o)}
            </button>
          );
        })}
      </div>
      {/* Invalid leftovers (e.g. after changing class) */}
      {values.filter((v) => !slot.options!.includes(v)).map((v) => (
        <button key={v} className="chip mt-2 border-warn text-warn" onClick={() => setChoice(slot.id, values.filter((x) => x !== v))}>
          {t(v)} ✕ (invalid)
        </button>
      ))}
    </div>
  );
}

export function TextSlot({ slot }: { slot: ChoiceSlot }) {
  const { c, setChoice } = useCharacter();
  const values = picks(c, slot.id);
  const listId = `dl-${slot.kind}`;
  const filledCount = values.filter((v) => v.trim()).length;
  const t = useT();
  return (
    <div>
      <SlotHeader slot={slot} n={filledCount} />
      <div className="grid gap-2 sm:grid-cols-2">
        {Array.from({ length: slot.count }, (_, i) => (
          <input
            key={i}
            className="input"
            value={values[i] ?? ''}
            list={slot.kind === 'language' ? listId : undefined}
            placeholder={slot.kind === 'language' ? 'Language…' : slot.kind === 'weapon' ? t('e.g. Lightsaber, Blaster rifle') : 'Tool…'}
            aria-label={`${t(slot.label)} ${i + 1}`}
            onChange={(e) => {
              const next = Array.from({ length: slot.count }, (_, j) => values[j] ?? '');
              next[i] = e.target.value;
              // Trim trailing empties so counting stays honest.
              while (next.length && !next[next.length - 1]) next.pop();
              setChoice(slot.id, next);
            }}
          />
        ))}
      </div>
      {slot.kind === 'language' && (
        <datalist id={listId}>
          {KNOWN_LANGUAGES.map((l) => (
            <option key={l} value={l} />
          ))}
        </datalist>
      )}
    </div>
  );
}

export interface RichOption {
  id: string;
  title: string;
  body: string;
  meta?: string;
  badges?: { text: string; tone: 'accent' | 'warn' | 'ok' | 'muted'; title?: string }[];
  expanded?: boolean;
}

/** Searchable list of options with descriptions; used for styles, maneuvers, feats, powers. */
export function RichOptionList({
  options,
  selected,
  max,
  onToggle,
  searchPlaceholder = 'Search…',
  extraFilters,
  emptyText = 'No matches.',
}: {
  options: RichOption[];
  selected: string[];
  max: number;
  onToggle: (id: string) => void;
  searchPlaceholder?: string;
  extraFilters?: React.ReactNode;
  emptyText?: string;
}) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const t = useT();
  // Search what the user sees (aliased names and text).
  const needle = q.toLowerCase();
  const shown = options.filter(
    (o) => !q || t(o.title).toLowerCase().includes(needle) || t(o.body).toLowerCase().includes(needle),
  );
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <input className="input max-w-xs" placeholder={t(searchPlaceholder)} value={q} onChange={(e) => setQ(e.target.value)} />
        {extraFilters}
        <span className="ml-auto text-xs text-muted">{shown.length} shown</span>
      </div>
      <ul className="max-h-[32rem] divide-y divide-line overflow-y-auto rounded-md border border-line">
        {shown.length === 0 && <li className="p-3 text-sm text-muted">{emptyText}</li>}
        {shown.map((o) => {
          const on = selected.includes(o.id);
          const full = !on && max > 1 && selected.length >= max;
          const isOpen = open === o.id || o.expanded;
          return (
            <li key={o.id} className={on ? 'bg-accent/10' : ''}>
              <div className="flex items-start gap-2 px-3 py-2">
                <input
                  type={max === 1 ? 'radio' : 'checkbox'}
                  className="mt-1 accent-[rgb(var(--accent))]"
                  checked={on}
                  disabled={full}
                  onChange={() => onToggle(o.id)}
                  aria-label={t(o.title)}
                />
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpen(isOpen ? null : o.id)}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`font-medium ${on ? 'text-accent' : ''}`}>{t(o.title)}</span>
                    {o.badges?.map((b, i) => (
                      <Badge key={i} tone={b.tone} title={b.title}>
                        {t(b.text)}
                      </Badge>
                    ))}
                  </div>
                  {o.meta && <div className="text-xs text-muted">{t(o.meta)}</div>}
                </button>
              </div>
              {isOpen && <RichText text={o.body} className="px-9 pb-3" />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function slotToggle(values: string[], id: string, max: number) {
  return toggle(values, id, max);
}

/** Renders the right editor for a slot (except powers, handled by PowersStep). */
export default function SlotEditor({ slot }: { slot: ChoiceSlot }) {
  if ((slot.kind === 'tool' || slot.kind === 'weapon' || slot.kind === 'language') && !slot.options) return <TextSlot slot={slot} />;
  if (slot.kind === 'fightingStyle' || slot.kind === 'maneuver' || slot.kind === 'option') return <DescribedSlot slot={slot} />;
  if (slot.kind === 'feat') return <FeatSlot slot={slot} />;
  return <ChipSlot slot={slot} />;
}

/** Feat taken at an ASI level. Feats whose checkable prerequisites aren't met are hidden. */
function FeatSlot({ slot }: { slot: ChoiceSlot }) {
  const { c, d, setChoice } = useCharacter();
  const includeExpanded = useIncludeExpanded();
  const values = picks(c, slot.id);
  const owned = new Set(d.feats.map((f) => f.feat.id));
  const options = FEATS.filter((f) => {
    if (values.includes(f.id)) return true;
    if (!includeExpanded && f.raw.contentType !== 'Core') return false;
    if (owned.has(f.id) && !f.repeatable) return false;
    return !checkFeatPrereq(f.raw.prerequisite, d).hard;
  }).map((f) => {
    const { problem } = checkFeatPrereq(f.raw.prerequisite, d, f.id);
    return {
      id: f.id,
      title: f.id,
      body: f.raw.text,
      meta: f.raw.prerequisite ? `Prerequisite: ${f.raw.prerequisite}` : undefined,
      badges: [
        ...(problem ? [{ text: 'Prereq', tone: 'warn' as const, title: problem }] : []),
        ...(f.asiOptions ? [{ text: '+1 ASI', tone: 'muted' as const }] : []),
        ...(f.raw.contentType !== 'Core' ? [{ text: 'EC', tone: 'muted' as const }] : []),
      ],
    };
  });
  return (
    <div>
      <SlotHeader slot={slot} n={values.length} />
      <RichOptionList
        options={options}
        selected={values}
        max={1}
        onToggle={(id) => setChoice(slot.id, toggle(values, id, 1))}
        searchPlaceholder="Search feats…"
        emptyText="No feats available."
      />
      <p className="mt-1 text-xs text-muted">
        Feats you don't qualify for (level, ability scores, casting, type, size or a required feat) are hidden.
      </p>
    </div>
  );
}

function DescribedSlot({ slot }: { slot: ChoiceSlot }) {
  const { c, setChoice } = useCharacter();
  const includeExpanded = useIncludeExpanded();
  const values = picks(c, slot.id);
  const source =
    slot.kind === 'option'
      ? (slot.options ?? []).map((o) => ({
          id: o,
          title: slot.optionLabels?.[o] ?? o,
          body: slot.descriptions?.[o] ?? '',
          expandedContent: false,
        }))
      : slot.kind === 'fightingStyle'
        ? fightingStyleOptions()
        : maneuverOptions();
  const options = source.filter((o) => includeExpanded || !o.expandedContent || values.includes(o.id));
  return (
    <div>
      <SlotHeader slot={slot} n={values.length} />
      <RichOptionList
        options={options}
        selected={values}
        max={slot.count}
        onToggle={(id) => setChoice(slot.id, toggle(values, id, slot.count))}
        searchPlaceholder={`Search ${slot.label.toLowerCase()}…`}
        emptyText={slot.kind === 'option' ? 'Nothing to choose from yet.' : undefined}
      />
    </div>
  );
}

export function useIncludeExpanded() {
  return useStore((s) => s.settings.includeExpanded);
}

const fightingStyleOptions = () =>
  FIGHTING_STYLES.map((f) => ({
    id: f.name,
    title: f.name,
    body: f.description,
    expandedContent: f.contentType !== 'Core',
    badges: f.contentType !== 'Core' ? [{ text: 'EC', tone: 'muted' as const }] : [],
  }));

const maneuverOptions = () =>
  MANEUVERS.map((m) => ({
    id: m.name,
    title: m.name,
    meta: m.type,
    body: m.description,
    expandedContent: m.contentType !== 'Core',
    badges: [
      ...(m.prerequisite ? [{ text: m.prerequisite, tone: 'warn' as const, title: 'Prerequisite' }] : []),
      ...(m.contentType !== 'Core' ? [{ text: 'EC', tone: 'muted' as const }] : []),
    ],
  }));
