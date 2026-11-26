import type { ReactNode } from 'react';
import { ABILITIES, ABILITY_ABBR } from '../model/types';
import { fmtMod } from '../rules';
import { href, navigate } from '../router';
import { exportCharacter, useStore } from '../store';
import { MAX_LEVEL } from '../model/character';
import { CharacterContext, useCharacterState } from '../store/useCharacter';
import { Badge, IssueList } from '../components/shared/Badges';
import RichText from '../components/shared/RichText';
import NotFound from './NotFound';
import { useT } from '../aliases/useT';

function Box({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  const t = useT();
  return (
    <section className={`panel print-break-avoid p-3 ${className}`}>
      <h2 className="h-section mb-2 text-xs">{t(title)}</h2>
      {children}
    </section>
  );
}

function Big({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="panel print-break-avoid p-2 text-center">
      <div className="label text-[10px]">{label}</div>
      <div className="font-mono text-2xl">{value}</div>
      {sub && <div className="text-[10px] text-muted">{sub}</div>}
    </div>
  );
}

const dash = (ok: boolean, v: ReactNode) => (ok ? v : '—');

export default function Sheet({ id }: { id: string }) {
  const ctx = useCharacterState(id);
  const t = useT();
  if (!ctx) return <NotFound />;
  const { c, d, issues, setLevel } = ctx;
  const ok = d.abilitiesComplete;
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');

  return (
    <CharacterContext.Provider value={ctx}>
      <div className="space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-2">
          <BackLink campaignId={c.campaignId} />
          <div className="flex flex-wrap gap-2">
            <a className="btn" href={href.build(id)}>
              Edit
            </a>
            {d.cls && c.level < MAX_LEVEL && (
              <button
                className="btn"
                onClick={() => {
                  setLevel(c.level + 1);
                  navigate(href.build(id, 'levels'));
                }}
              >
                Level up → {c.level + 1}
              </button>
            )}
            <button className="btn" onClick={() => exportCharacter(c)}>
              Export JSON
            </button>
            <button className="btn btn-primary" onClick={() => window.print()}>
              Print / Save PDF
            </button>
          </div>
        </div>

        {(errors.length > 0 || warnings.length > 0) && (
          <div className="no-print">
            <IssueList issues={[...errors, ...warnings]} />
          </div>
        )}

        {/* Header */}
        <header className="panel flex flex-wrap items-end justify-between gap-3 p-4">
          <div>
            <div className="label">Character name</div>
            <h1 className="text-3xl font-semibold">{c.details.name || 'Unnamed'}</h1>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4">
            {[
              ['Class & level', d.cls ? `${t(d.cls.id)} ${c.level}` : '—'],
              [t('Species'), t(d.species?.id) || '—'],
              ['Background', t(d.background?.id) || '—'],
              ['Alignment', c.details.alignment || '—'],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="label text-[10px]">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </header>

        <div className="grid gap-4 md:grid-cols-[12rem_1fr] print:grid-cols-[11rem_1fr]">
          {/* Left column: abilities */}
          <div className="grid grid-cols-3 content-start gap-2 self-start md:grid-cols-1">
            {ABILITIES.map((a) => {
              const l = d.abilities[a];
              return (
                <Big
                  key={a}
                  label={a}
                  value={l.total === null ? '—' : fmtMod(l.mod)}
                  sub={l.total === null ? '' : `${ABILITY_ABBR[a]} ${l.total}`}
                />
              );
            })}
          </div>

          <div className="space-y-4">
            {/* Combat strip */}
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              <Big label="Armor Class" value={dash(ok, d.ac.value)} sub={d.ac.label} />
              <Big label="Hit Points" value={d.hp ?? '—'} sub={d.hitDie ? `Hit dice ${c.level}d${d.hitDie}` : ''} />
              <Big label="Initiative" value={dash(ok, fmtMod(d.initiative))} />
              <Big
                label="Speed"
                value={d.speed ? `${d.speed}` : '—'}
                sub={
                  [
                    d.speedNote,
                    d.climbSpeed && `climb ${d.climbSpeed}`,
                    d.swimSpeed && `swim ${d.swimSpeed}`,
                    d.darkvision && `darkvision ${d.darkvision}`,
                    d.tremorsense && `tremorsense ${d.tremorsense}`,
                  ]
                    .filter(Boolean)
                    .join(', ') || 'ft.'
                }
              />
              <Big label="Proficiency" value={fmtMod(d.proficiencyBonus)} />
              <Big label="Passive Perc." value={dash(ok, d.passivePerception)} />
            </div>
            <p className="text-xs text-muted">
              AC assumes no armor (starting equipment isn't tracked).
              {d.ac.alternatives.length > 0 && ` Also: ${d.ac.alternatives.map((a) => `${a.value} ${a.label}`).join('; ')}.`}
            </p>

            {d.classResources.length > 0 && (
              <Box title={`${d.cls!.id} resources (level ${c.level})`}>
                <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                  {d.classResources.map((r) => (
                    <div key={r.label}>
                      <dt className="label text-[10px]">{t(r.label)}</dt>
                      <dd className="font-mono">{r.value}</dd>
                    </div>
                  ))}
                </dl>
              </Box>
            )}

            <div className="grid gap-4 lg:grid-cols-2">
              <Box title="Saving throws">
                <ul className="grid grid-cols-2 gap-x-4 text-sm">
                  {ABILITIES.map((a) => (
                    <li key={a} className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full border border-accent ${d.saves[a].proficient ? 'bg-accent' : ''}`} />
                      <span className="w-8 font-mono">{dash(ok, fmtMod(d.saves[a].bonus))}</span>
                      {a}
                    </li>
                  ))}
                </ul>
              </Box>

              <Box title="Skills">
                <ul className="grid grid-cols-1 gap-x-4 text-sm sm:grid-cols-2">
                  {d.skills.map((s) => (
                    <li key={s.name} className="flex items-center gap-2" title={t(s.sources.join(', '))}>
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full border border-accent ${s.proficient ? 'bg-accent' : ''} ${
                          s.expertise ? 'ring-2 ring-accent/50' : ''
                        }`}
                      />
                      <span className="w-8 font-mono">{dash(ok, fmtMod(s.bonus))}</span>
                      <span className={s.proficient ? '' : 'text-muted'}>
                        {s.name} <span className="text-[10px] text-muted">({ABILITY_ABBR[s.ability]})</span>
                        {s.expertise && <span className="ml-1 text-[10px] text-accent">EXP</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </Box>
            </div>

            <Box title="Proficiencies & languages">
              <dl className="grid gap-1 text-sm">
                {[
                  ['Armor', d.armor],
                  ['Weapons', d.weapons],
                  ['Tools', d.tools],
                  ['Languages', d.languages],
                ].map(([k, v]) => (
                  <div key={k as string} className="flex gap-2">
                    <dt className="label w-24 shrink-0 pt-0.5">{k}</dt>
                    <dd>{t((v as string[]).join(', ')) || '—'}</dd>
                  </div>
                ))}
              </dl>
            </Box>

            {d.casting && (
              <Box title={`${d.casting.type} casting`}>
                <div className="mb-2 flex flex-wrap gap-x-6 gap-y-1 text-sm">
                  <span>
                    {t(d.casting.type)} points: <b className="font-mono">{dash(ok, d.casting.points)}</b>{' '}
                    <span className="text-xs text-muted">({t(d.casting.pointsFormula)})</span>
                  </span>
                  <span>
                    Max power level: <b className="font-mono">{d.casting.maxPowerLevel}</b>
                  </span>
                </div>
                <table className="mb-3 text-sm">
                  <thead>
                    <tr className="text-left">
                      <th className="label pr-4 font-normal">Ability</th>
                      <th className="label pr-4 font-normal">Save DC</th>
                      <th className="label font-normal">Attack</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.casting.dcs.map((x) => (
                      <tr key={x.label}>
                        <td className="pr-4">{t(x.label)}</td>
                        <td className="pr-4 font-mono">{dash(ok, x.dc)}</td>
                        <td className="font-mono">{dash(ok, fmtMod(x.attack))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <ul className="divide-y divide-line text-sm">
                  {d.powers.map((p) => (
                    <li key={p.name} className="py-1.5">
                      <details>
                        <summary className="cursor-pointer">
                          <span className="font-medium">{t(p.name)}</span>{' '}
                          <span className="text-xs text-muted">
                            {p.level === 0 ? 'At-will' : `Lvl ${p.level}`} · {p.castingPeriodText} · {p.range} · {p.duration}
                          </span>{' '}
                          {p.powerType === 'Force' && <Badge>{p.forceAlignment}</Badge>}
                        </summary>
                        <RichText text={p.description} className="mt-1" />
                      </details>
                    </li>
                  ))}
                  {d.powers.length === 0 && <li className="py-1.5 text-muted">No powers chosen.</li>}
                </ul>
              </Box>
            )}

            {d.speciesPowers.length > 0 && (
              <Box title="Species powers">
                <ul className="divide-y divide-line text-sm">
                  {d.speciesPowers.map(({ power: p, ability, usage, dc, attack }) => (
                    <li key={p.name} className="py-1.5">
                      <details>
                        <summary className="cursor-pointer">
                          <span className="font-medium">{t(p.name)}</span>{' '}
                          <span className="text-xs text-muted">
                            {usage} · {t(p.powerType)} · {p.castingPeriodText} · {p.range} · {ability.slice(0, 3).toUpperCase()} DC{' '}
                            {dash(ok, dc)}, attack {dash(ok, fmtMod(attack))}
                          </span>
                        </summary>
                        <RichText text={p.description} className="mt-1" />
                      </details>
                    </li>
                  ))}
                </ul>
              </Box>
            )}

            {d.superiority && (
              <Box title="Maneuvers">
                <p className="mb-2 text-sm">
                  Superiority dice: <b className="font-mono">{d.superiority.dice}</b> ·{' '}
                  {t(d.superiority.dcs.map((x) => `${x.label} DC ${ok ? x.dc : '—'}`).join(' · '))}
                </p>
                {d.maneuvers.map((m) => (
                  <details key={m.name} className="text-sm">
                    <summary className="cursor-pointer font-medium">
                      {t(m.name)} <span className="text-xs text-muted">({t(m.type)})</span>
                    </summary>
                    <RichText text={m.description} />
                  </details>
                ))}
              </Box>
            )}

            <Box title="Features & traits">
              <div className="space-y-1">
                {d.features.map((f) => (
                  <details key={`${f.source}-${f.name}`} className="print-break-avoid text-sm" open={false}>
                    <summary className="cursor-pointer">
                      <span className="font-medium">{t(f.name)}</span> <span className="text-xs text-muted">· {t(f.source)}</span>
                    </summary>
                    <RichText text={f.text} />
                  </details>
                ))}
              </div>
            </Box>

            <div className="grid gap-4 lg:grid-cols-2">
              <Box title="Personality">
                <dl className="space-y-2 text-sm">
                  {[
                    ['Traits', c.details.personalityTraits],
                    ['Ideal', c.details.ideal],
                    ['Bond', c.details.bond],
                    ['Flaw', c.details.flaw],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt className="label text-[10px]">{k}</dt>
                      <dd className="whitespace-pre-wrap">{v || '—'}</dd>
                    </div>
                  ))}
                </dl>
              </Box>
              <Box title="Appearance">
                <dl className="grid grid-cols-3 gap-2 text-sm">
                  {(['age', 'height', 'weight', 'skin', 'hair', 'eyes'] as const).map((k) => (
                    <div key={k}>
                      <dt className="label text-[10px]">{k}</dt>
                      <dd>{c.details[k] || '—'}</dd>
                    </div>
                  ))}
                </dl>
              </Box>
            </div>

            {c.details.backstory && (
              <Box title="Backstory">
                <p className="whitespace-pre-wrap text-sm">{c.details.backstory}</p>
              </Box>
            )}
          </div>
        </div>
      </div>
    </CharacterContext.Provider>
  );
}

/** Back to the character's campaign, or home for characters without one. */
function BackLink({ campaignId }: { campaignId: string | null }) {
  const name = useStore((s) => (campaignId ? s.campaigns[campaignId]?.name : undefined));
  return (
    <a className="btn" href={name && campaignId ? href.campaign(campaignId) : href.roster()}>
      ← {name ?? 'Home'}
    </a>
  );
}
