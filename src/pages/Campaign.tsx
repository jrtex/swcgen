import { useState } from 'react';
import { href, navigate } from '../router';
import { charactersIn, exportCampaign, useStore } from '../store';
import { CharacterCard } from '../components/shared/CharacterCard';
import { ImportButton } from '../components/shared/ImportButton';
import NotFound from './NotFound';

export default function Campaign({ id }: { id: string }) {
  const campaign = useStore((s) => s.campaigns[id]);
  const characters = useStore((s) => s.characters);
  const order = useStore((s) => s.order);
  const campaigns = useStore((s) => s.campaigns);
  const sets = useStore((s) => s.settings.aliases.sets);
  const create = useStore((s) => s.create);
  const updateCampaign = useStore((s) => s.updateCampaign);
  const deleteCampaign = useStore((s) => s.deleteCampaign);
  const moveCharacter = useStore((s) => s.moveCharacter);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!campaign) return <NotFound what="campaign" />;

  const members = charactersIn({ characters, order }, id);
  const others = order.map((x) => characters[x]).filter((c) => c && c.campaignId !== id);
  const set = campaign.aliasSetId ? sets.find((x) => x.id === campaign.aliasSetId) : undefined;

  const remove = () => {
    const n = members.length;
    const msg =
      n === 0
        ? `Delete the campaign "${campaign.name}"?`
        : `Delete the campaign "${campaign.name}"? Its ${n} ${n === 1 ? 'character' : 'characters'} will be kept, with no campaign.`;
    if (!confirm(msg)) return;
    deleteCampaign(id);
    navigate(href.roster());
  };

  return (
    <div className="space-y-5">
      <a className="btn" href={href.roster()}>
        ← Home
      </a>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-semibold">{campaign.name}</h1>
          <p className="text-sm text-muted">Aliases: {set?.name ?? 'Star Wars defaults'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
            {editing ? 'Done' : 'Edit campaign'}
          </button>
          <button className="btn" onClick={() => exportCampaign(id)}>
            Export campaign
          </button>
          <button className="btn btn-danger" onClick={remove}>
            Delete
          </button>
        </div>
      </div>

      {editing ? (
        <section className="panel grid gap-3 p-4">
          <label className="grid gap-1 text-sm">
            <span className="h-section">Name</span>
            <input
              className="input"
              value={campaign.name}
              onChange={(e) => updateCampaign(id, { name: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="h-section">Alias set</span>
            <select
              className="input"
              value={campaign.aliasSetId ?? ''}
              onChange={(e) => updateCampaign(id, { aliasSetId: e.target.value || null })}
            >
              <option value="">None (Star Wars defaults)</option>
              {sets.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
            <span className="text-xs text-muted">
              Used on this page and on its characters' builder and sheet. Manage sets in{' '}
              <a className="underline hover:text-accent" href={href.settings()}>
                Settings
              </a>
              .
            </span>
          </label>
          <label className="grid gap-1 text-sm">
            <span className="h-section">Description / notes</span>
            <textarea
              className="input min-h-[6rem]"
              value={campaign.description}
              placeholder="GM, schedule, house rules…"
              onChange={(e) => updateCampaign(id, { description: e.target.value })}
            />
          </label>
        </section>
      ) : (
        campaign.description && <p className="panel whitespace-pre-wrap p-4 text-sm">{campaign.description}</p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button className="btn btn-primary" onClick={() => navigate(href.build(create(id)))}>
          + New character
        </button>
        <ImportButton campaignId={id} label="Import character" onError={setError} />
        {others.length > 0 && (
          <select
            className="input w-auto"
            aria-label="Add an existing character to this campaign"
            value=""
            onChange={(e) => e.target.value && moveCharacter(e.target.value, id)}
          >
            <option value="">Add existing ▾</option>
            {others.map((c) => (
              <option key={c.id} value={c.id}>
                {c.details.name || 'Unnamed'} ({c.campaignId ? (campaigns[c.campaignId]?.name ?? 'No campaign') : 'No campaign'})
              </option>
            ))}
          </select>
        )}
      </div>
      {error && <div className="rounded-md border border-warn/50 bg-warn/10 p-3 text-sm text-warn">{error}</div>}

      {members.length === 0 ? (
        <p className="panel p-6 text-center text-muted">No characters in this campaign yet.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((c) => (
            <CharacterCard key={c.id} c={c} />
          ))}
        </ul>
      )}
    </div>
  );
}
