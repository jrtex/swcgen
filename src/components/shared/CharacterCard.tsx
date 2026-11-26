import { derive, validate } from '../../rules';
import { href, navigate } from '../../router';
import { exportCharacter, setLevel, useStore } from '../../store';
import { MAX_LEVEL, type Character } from '../../model/character';
import { Badge } from './Badges';
import { useT } from '../../aliases/useT';

/** A roster card for one character, with its actions and a "Move to…" campaign picker. */
export function CharacterCard({ c }: { c: Character }) {
  const t = useT();
  const duplicate = useStore((s) => s.duplicate);
  const remove = useStore((s) => s.remove);
  const moveCharacter = useStore((s) => s.moveCharacter);
  const campaignOrder = useStore((s) => s.campaignOrder);
  const campaigns = useStore((s) => s.campaigns);
  const d = derive(c);
  const errors = validate(c, d).filter((i) => i.severity === 'error').length;
  const id = c.id;
  const moveId = `move-${id}`;

  return (
    <li className="panel flex flex-col gap-3 p-4">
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
      <div className="flex items-center gap-2 text-sm">
        <label htmlFor={moveId} className="shrink-0 text-muted">
          Move to
        </label>
        <select
          id={moveId}
          className="input min-w-0 flex-1 py-1"
          value={c.campaignId ?? ''}
          onChange={(e) => moveCharacter(id, e.target.value || null)}
        >
          <option value="">No campaign</option>
          {campaignOrder.map((cid) =>
            campaigns[cid] ? (
              <option key={cid} value={cid}>
                {campaigns[cid].name}
              </option>
            ) : null,
          )}
        </select>
      </div>
    </li>
  );
}
