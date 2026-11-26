import { useState } from 'react';
import { href, navigate } from '../router';
import { charactersIn, useStore } from '../store';
import { CharacterCard } from '../components/shared/CharacterCard';
import { ImportButton } from '../components/shared/ImportButton';

/** Asks for a name and creates a campaign; returns its id, or null if cancelled. */
function promptNewCampaign(): string | null {
  const name = prompt('Name the new campaign:', 'New campaign');
  if (name === null) return null;
  return useStore.getState().createCampaign(name);
}

export default function Roster() {
  const characters = useStore((s) => s.characters);
  const order = useStore((s) => s.order);
  const campaigns = useStore((s) => s.campaigns);
  const campaignOrder = useStore((s) => s.campaignOrder);
  const sets = useStore((s) => s.settings.aliases.sets);
  const create = useStore((s) => s.create);
  const [error, setError] = useState<string | null>(null);

  const loose = charactersIn({ characters, order }, null);
  const counts = new Map<string, number>();
  for (const c of Object.values(characters)) if (c.campaignId) counts.set(c.campaignId, (counts.get(c.campaignId) ?? 0) + 1);

  const newCampaign = () => {
    const id = promptNewCampaign();
    if (id) navigate(href.campaign(id));
  };

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">Campaigns</h1>
            <p className="text-sm text-muted">Group characters and pick the alias set they're shown with.</p>
          </div>
          <button className="btn btn-primary" onClick={newCampaign}>
            + New campaign
          </button>
        </div>
        {campaignOrder.length === 0 ? (
          <p className="panel p-4 text-sm text-muted">No campaigns yet.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {campaignOrder.map((id) => {
              const c = campaigns[id];
              if (!c) return null;
              const n = counts.get(id) ?? 0;
              const set = c.aliasSetId ? sets.find((x) => x.id === c.aliasSetId) : undefined;
              return (
                <li key={id}>
                  <a href={href.campaign(id)} className="panel group flex h-full flex-col gap-1 p-4">
                    <span className="text-lg font-semibold group-hover:text-accent">{c.name}</span>
                    <span className="text-sm text-muted">
                      {n} {n === 1 ? 'character' : 'characters'}
                    </span>
                    <span className="text-xs text-muted">Aliases: {set?.name ?? 'Star Wars defaults'}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">No campaign</h2>
            <p className="text-sm text-muted">
              Saved in this browser. Export to JSON to back up or move to another device.
            </p>
          </div>
          <div className="flex gap-2">
            <ImportButton onError={setError} />
            <button className="btn btn-primary" onClick={() => navigate(href.build(create()))}>
              + New character
            </button>
          </div>
        </div>
        {error && <div className="rounded-md border border-warn/50 bg-warn/10 p-3 text-sm text-warn">{error}</div>}

        {loose.length === 0 ? (
          <div className="panel flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-muted">
              {order.length === 0 ? 'No characters yet.' : 'Every character is in a campaign.'}
            </p>
            {order.length === 0 && (
              <button className="btn btn-primary" onClick={() => navigate(href.build(create()))}>
                Create your first character
              </button>
            )}
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {loose.map((c) => (
              <CharacterCard key={c.id} c={c} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
