import { useRef, useState } from 'react';
import { derive, validate } from '../rules';
import { href, navigate } from '../router';
import { exportCharacter, setLevel, useStore } from '../store';
import { MAX_LEVEL } from '../model/character';
import { Badge } from '../components/shared/Badges';
import { useT } from '../aliases/useT';

export default function Roster() {
  const { characters, order, create, duplicate, remove, importJson } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const t = useT();
  const [error, setError] = useState<string | null>(null);

  const onImport = async (f: File | undefined) => {
    if (!f) return;
    try {
      const id = importJson(await f.text());
      setError(null);
      navigate(href.sheet(id));
    } catch (e) {
      setError(`Couldn't import ${f.name}: ${(e as Error).message}`);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Your characters</h1>
          <p className="text-sm text-muted">Saved in this browser. Export to JSON to back up or move to another device.</p>
        </div>
        <div className="flex gap-2">
          <button className="btn" onClick={() => fileRef.current?.click()}>
            Import JSON
          </button>
          <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => onImport(e.target.files?.[0])} />
          <button className="btn btn-primary" onClick={() => navigate(href.build(create()))}>
            + New character
          </button>
        </div>
      </div>
      {error && <div className="rounded-md border border-warn/50 bg-warn/10 p-3 text-sm text-warn">{error}</div>}

      {order.length === 0 ? (
        <div className="panel flex flex-col items-center gap-3 p-10 text-center">
          <p className="text-muted">No characters yet.</p>
          <button className="btn btn-primary" onClick={() => navigate(href.build(create()))}>
            Create your first character
          </button>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {order.map((id) => {
            const c = characters[id];
            if (!c) return null;
            const d = derive(c);
            const errors = validate(c, d).filter((i) => i.severity === 'error').length;
            return (
              <li key={id} className="panel flex flex-col gap-3 p-4">
                <a href={href.sheet(id)} className="group">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-lg font-semibold group-hover:text-accent">{c.details.name || 'Unnamed'}</span>
                    {errors ? <Badge tone="warn">{errors} to do</Badge> : <Badge tone="ok">Complete</Badge>}
                  </div>
                  <div className="text-sm text-muted">
                    Level {c.level} {t([d.species?.id, d.cls?.id].filter(Boolean).join(' ')) || 'character'}
                    {d.background && ` · ${t(d.background.id)}`}
                  </div>
                  <div className="mt-1 text-xs text-muted">Updated {new Date(c.updatedAt).toLocaleString()}</div>
                </a>
                <div className="mt-auto flex flex-wrap gap-1.5">
                  <a className="btn" href={href.build(id)}>
                    Edit
                  </a>
                  {d.cls && c.level < MAX_LEVEL && (
                    <button
                      className="btn"
                      onClick={() => {
                        setLevel(id, c.level + 1);
                        navigate(href.build(id, 'levels'));
                      }}
                    >
                      Level up
                    </button>
                  )}
                  <button className="btn" onClick={() => duplicate(id)}>
                    Duplicate
                  </button>
                  <button className="btn" onClick={() => exportCharacter(c)}>
                    Export
                  </button>
                  <button
                    className="btn btn-danger"
                    onClick={() => {
                      if (confirm(`Delete ${c.details.name || 'this character'}? This can't be undone.`)) remove(id);
                    }}
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
