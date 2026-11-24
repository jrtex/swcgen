import { useMemo, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import { POWERS } from '../data';
import { compileAliases, DEFAULT_ALIASES, EXAMPLE_PACK, parsePack, type AliasEntry, type AliasPack } from '../aliases';
import { exportAliasPack, useStore } from '../store';
import { Section } from '../components/steps/common';

const SAMPLE_POWER = POWERS.find((p) => p.name === 'Saber Throw') ?? POWERS.find((p) => p.powerType === 'Force');
const SAMPLE_TEXT =
  "Species: Wookiee. Force powers known: 4. Droids can't take forcecasting or techcasting classes. Your lightsaber costs 300 credits.";

export default function Settings() {
  const aliases = useStore((s) => s.settings.aliases) ?? DEFAULT_ALIASES;
  const setSettings = useStore((s) => s.setSettings);
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const { pack, enabled } = aliases;

  const save = (patch: Partial<typeof aliases>) => setSettings({ aliases: { ...aliases, ...patch } });
  const setPack = (p: AliasPack) => save({ pack: p });
  const setEntry = (i: number, patch: Partial<AliasEntry>) =>
    setPack({ ...pack, entries: pack.entries.map((e, j) => (j === i ? { ...e, ...patch } : e)) });

  // Preview the pack being edited even while aliases are switched off.
  const preview = useMemo(() => compileAliases(pack.entries), [pack.entries]);

  const onImport = async (f: File | undefined) => {
    if (!f) return;
    try {
      const imported = parsePack(JSON.parse(await f.text()));
      save({ pack: imported, enabled: true });
      setError(null);
    } catch (e) {
      setError(`Couldn't import ${f.name}: ${(e as Error).message}`);
    }
  };

  const dupes = new Set(
    pack.entries
      .map((e) => e.from.trim().toLowerCase())
      .filter((v, i, all) => v && all.indexOf(v) !== i),
  );

  return (
    <div className="space-y-4">
      {/* Plain markup (not StepIntro) so this page's own text isn't aliased. */}
      <div>
        <h1 className="text-2xl font-semibold">Setting</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">
        Play the SW5e rules in another setting by renaming its terms. Each row replaces an SW5e word everywhere it's shown:
        labels, names of species, powers and features, and rules text. Your characters are not changed, so you can switch
        back at any time.
        </p>
      </div>

      <Section
        title="Aliases"
        right={
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="accent-[rgb(var(--accent))]"
              checked={enabled}
              onChange={(e) => save({ enabled: e.target.checked })}
            />
            Use these aliases
          </label>
        }
      >
        <div className="mb-3 flex flex-wrap items-end gap-2">
          <label className="block">
            <span className="label mb-1 block">Setting name</span>
            <input className="input w-64" value={pack.name} onChange={(e) => setPack({ ...pack, name: e.target.value })} />
          </label>
          <div className="ml-auto flex flex-wrap gap-2">
            <button
              className="btn"
              onClick={() => {
                if (!pack.entries.length || confirm(`Replace your ${pack.entries.length} rows with the example?`)) {
                  save({ pack: structuredClone(EXAMPLE_PACK), enabled: true });
                }
              }}
            >
              Load example
            </button>
            <button className="btn" onClick={() => fileRef.current?.click()}>
              Import…
            </button>
            <button className="btn" onClick={() => exportAliasPack(pack)} disabled={!pack.entries.length}>
              Export
            </button>
            <button
              className="btn btn-danger"
              disabled={!pack.entries.length && !enabled}
              onClick={() => confirm('Remove all aliases and go back to Star Wars terms?') && save(structuredClone(DEFAULT_ALIASES))}
            >
              Reset to Star Wars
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
              {pack.entries.map((e, i) => (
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
                      onClick={() => setPack({ ...pack, entries: pack.entries.filter((_, j) => j !== i) })}
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
              {pack.entries.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-2 text-muted">
                    No aliases yet. Add a row, or load the example to start from.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {dupes.size > 0 && <p className="mt-1 text-xs text-warn">Some terms are listed twice; only one of them is used.</p>}
        <button className="btn mt-2" onClick={() => setPack({ ...pack, entries: [...pack.entries, { from: '', to: '', wholeWord: true }] })}>
          + Add row
        </button>
        <p className="mt-3 text-xs text-muted">
          Matching ignores case and keeps the original's capitalisation (force → telekinetic, Force → Telekinetic). Whole-word
          rows also cover plurals (Droid → Constructs for “Droids”). Longer terms are replaced first, so “Force Points” can
          have its own alias alongside “Force”. Turn off “Whole word” for terms that appear inside longer words, like
          “forcecasting”.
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
        {!enabled && pack.entries.length > 0 && (
          <p className="mt-2 text-xs text-warn">Aliases are off. Tick “Use these aliases” to apply them across the app.</p>
        )}
      </Section>
    </div>
  );
}
