import { useMemo, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import { POWERS } from '../data';
import { compileAliases, DEFAULT_ALIASES, EXAMPLE_PACK, parsePack, type AliasEntry, type AliasSet } from '../aliases';
import { exportAliasPack, useStore } from '../store';
import { Section } from '../components/steps/common';

const SAMPLE_POWER = POWERS.find((p) => p.name === 'Saber Throw') ?? POWERS.find((p) => p.powerType === 'Force');
const SAMPLE_TEXT =
  "Species: Wookiee. Force powers known: 4. Droids can't take forcecasting or techcasting classes. Your lightsaber costs 300 credits.";

export default function Settings() {
  const { sets, activeId } = useStore((s) => s.settings.aliases) ?? DEFAULT_ALIASES;
  const addAliasSet = useStore((s) => s.addAliasSet);
  const deleteAliasSet = useStore((s) => s.deleteAliasSet);
  const setActiveAliasSet = useStore((s) => s.setActiveAliasSet);
  const campaigns = useStore((s) => s.campaigns);
  const usedBy = (setId: string) => Object.values(campaigns).filter((c) => c.aliasSetId === setId).map((c) => c.name);
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(activeId ?? sets[0]?.id ?? null);
  const editing = sets.find((x) => x.id === editingId) ?? null;

  const add = (name: string, entries: AliasEntry[]) => setEditingId(addAliasSet({ name, entries: structuredClone(entries) }));

  const onImport = async (f: File | undefined) => {
    if (!f) return;
    try {
      const pack = parsePack(JSON.parse(await f.text()));
      const id = addAliasSet(pack);
      setEditingId(id);
      setActiveAliasSet(id);
      setError(null);
    } catch (e) {
      setError(`Couldn't import ${f.name}: ${(e as Error).message}`);
    }
  };

  const remove = (x: AliasSet) => {
    const users = usedBy(x.id);
    const note = users.length
      ? `\n\nUsed by ${users.length === 1 ? 'the campaign' : 'the campaigns'} ${users.map((n) => `"${n}"`).join(', ')}, which will switch to the Star Wars defaults.`
      : '';
    if (!confirm(`Delete the alias set "${x.name}"? This can't be undone.${note}`)) return;
    deleteAliasSet(x.id);
    if (editingId === x.id) setEditingId(sets.find((y) => y.id !== x.id)?.id ?? null);
  };

  return (
    <div className="space-y-4">
      {/* Plain markup (not StepIntro) so this page's own text isn't aliased. */}
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Play the SW5e rules in another setting by renaming its terms. Save as many alias sets as you like and pick the
          one to use. An alias set replaces SW5e words everywhere they're shown: labels, names of species, powers and
          features, and rules text. Your characters are not changed, so you can switch sets or go back to the Star Wars
          defaults at any time. Each campaign picks its own set; the default below applies everywhere else.
        </p>
      </div>

      <section className="panel flex flex-wrap items-center gap-3 p-4">
        <label htmlFor="active-set" className="h-section">
          Default (outside campaigns)
        </label>
        <select
          id="active-set"
          className="input w-auto min-w-[16rem]"
          value={activeId ?? ''}
          onChange={(e) => setActiveAliasSet(e.target.value || null)}
        >
          <option value="">None (Star Wars defaults)</option>
          {sets.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </section>

      <section className="panel p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="h-section">Your alias sets</h2>
          <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={() => add('New setting', [{ from: '', to: '', wholeWord: true }])}>
              + New set
            </button>
            <button className="btn" onClick={() => add(EXAMPLE_PACK.name, EXAMPLE_PACK.entries)}>
              New from example
            </button>
            <button className="btn" onClick={() => fileRef.current?.click()}>
              Import…
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                onImport(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>
        </div>
        {error && <p className="mb-3 text-sm text-warn">{error}</p>}
        {sets.length === 0 ? (
          <p className="text-sm text-muted">No alias sets yet. Start a new one, or begin from the example.</p>
        ) : (
          <ul className="divide-y divide-line rounded-md border border-line">
            {sets.map((x) => {
              const on = x.id === activeId;
              const selected = x.id === editingId;
              return (
                <li key={x.id} className={`flex flex-wrap items-center gap-2 px-3 py-2 ${selected ? 'bg-accent/10' : ''}`}>
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => setEditingId(x.id)}
                    aria-current={selected ? 'true' : undefined}
                  >
                    <span className={`font-medium ${selected ? 'text-accent' : ''}`}>{x.name || 'Untitled'}</span>{' '}
                    <span className="text-xs text-muted">
                      · {x.entries.length} alias{x.entries.length === 1 ? '' : 'es'}
                    </span>
                    {on && <span className="badge ml-2 border-ok/60 text-ok">Default</span>}
                    {usedBy(x.id).length > 0 && (
                      <span className="ml-2 text-xs text-muted" title={usedBy(x.id).join(', ')}>
                        · used by {usedBy(x.id).length} campaign{usedBy(x.id).length === 1 ? '' : 's'}
                      </span>
                    )}
                  </button>
                  <div className="flex flex-wrap gap-1.5">
                    <button className="btn px-2 py-0.5" onClick={() => setEditingId(x.id)} disabled={selected}>
                      Edit
                    </button>
                    <button className="btn px-2 py-0.5" onClick={() => setActiveAliasSet(on ? null : x.id)}>
                      {on ? 'Clear default' : 'Make default'}
                    </button>
                    <button className="btn px-2 py-0.5" onClick={() => add(`${x.name} copy`, x.entries)}>
                      Duplicate
                    </button>
                    <button className="btn px-2 py-0.5" onClick={() => exportAliasPack({ name: x.name, entries: x.entries })}>
                      Export
                    </button>
                    <button className="btn btn-danger px-2 py-0.5" onClick={() => remove(x)}>
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {editing && <SetEditor key={editing.id} set={editing} active={editing.id === activeId} />}
    </div>
  );
}

function SetEditor({ set, active }: { set: AliasSet; active: boolean }) {
  const updateAliasSet = useStore((s) => s.updateAliasSet);
  const setActiveAliasSet = useStore((s) => s.setActiveAliasSet);
  const { entries } = set;
  const setEntries = (next: AliasEntry[]) => updateAliasSet(set.id, { entries: next });
  const setEntry = (i: number, patch: Partial<AliasEntry>) => setEntries(entries.map((e, j) => (j === i ? { ...e, ...patch } : e)));

  // Preview the set being edited even when it isn't the active one.
  const preview = useMemo(() => compileAliases(entries), [entries]);

  const dupes = new Set(
    entries.map((e) => e.from.trim().toLowerCase()).filter((v, i, all) => v && all.indexOf(v) !== i),
  );

  return (
    <>
      <Section
        title="Edit alias set"
        right={
          active ? (
            <span className="badge border-ok/60 text-ok">Default</span>
          ) : (
            <button className="btn" onClick={() => setActiveAliasSet(set.id)}>
              Make default
            </button>
          )
        }
      >
        <label className="mb-3 block">
          <span className="label mb-1 block">Name</span>
          <input className="input w-64" value={set.name} onChange={(e) => updateAliasSet(set.id, { name: e.target.value })} />
        </label>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th className="label pb-1 pr-2 font-normal">SW5e term</th>
                <th className="label pb-1 pr-2 font-normal">Your term</th>
                <th className="label pb-1 pr-2 font-normal" title="Off: also replace inside longer words, e.g. forcecasting">
                  Whole word
                </th>
                <th className="sr-only">Remove</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e, i) => (
                <tr key={i}>
                  <td className="py-1 pr-2">
                    <input
                      className={`input ${dupes.has(e.from.trim().toLowerCase()) ? 'border-warn' : ''}`}
                      value={e.from}
                      placeholder="e.g. Force"
                      aria-label={`SW5e term ${i + 1}`}
                      onChange={(ev) => setEntry(i, { from: ev.target.value })}
                    />
                  </td>
                  <td className="py-1 pr-2">
                    <input
                      className="input"
                      value={e.to}
                      placeholder="e.g. Telekinetic"
                      aria-label={`Your term ${i + 1}`}
                      onChange={(ev) => setEntry(i, { to: ev.target.value })}
                    />
                  </td>
                  <td className="py-1 pr-2 text-center">
                    <input
                      type="checkbox"
                      className="accent-[rgb(var(--accent))]"
                      checked={e.wholeWord}
                      aria-label={`Whole word ${i + 1}`}
                      onChange={(ev) => setEntry(i, { wholeWord: ev.target.checked })}
                    />
                  </td>
                  <td className="py-1 text-right">
                    <button
                      className="btn px-2 py-0.5"
                      aria-label={`Remove row ${i + 1}`}
                      onClick={() => setEntries(entries.filter((_, j) => j !== i))}
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
              {entries.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-2 text-muted">
                    No aliases in this set yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {dupes.size > 0 && <p className="mt-1 text-xs text-warn">Some terms are listed twice; only one of them is used.</p>}
        <button className="btn mt-2" onClick={() => setEntries([...entries, { from: '', to: '', wholeWord: true }])}>
          + Add row
        </button>
        <p className="mt-3 text-xs text-muted">
          Changes are saved as you type. Matching ignores case and keeps the original's capitalisation (force →
          telekinetic, Force → Telekinetic). Whole-word rows also cover plurals (Droid → Constructs for “Droids”). Longer
          terms are replaced first, so “Force Points” can have its own alias alongside “Force”. Turn off “Whole word” for
          terms that appear inside longer words, like “forcecasting”.
        </p>
      </Section>

      <Section title="Preview">
        <p className="mb-3 text-sm">{preview(SAMPLE_TEXT)}</p>
        {SAMPLE_POWER && (
          <div className="rounded-md border border-line p-3">
            <div className="font-medium">{preview(SAMPLE_POWER.name)}</div>
            <div className="prose-sw text-sm">
              <Markdown>{preview(SAMPLE_POWER.description.replace(/\r\n/g, '\n'))}</Markdown>
            </div>
          </div>
        )}
        {!active && <p className="mt-2 text-xs text-warn">This set isn't in use. Click “Use this set” to apply it across the app.</p>}
      </Section>
    </>
  );
}
