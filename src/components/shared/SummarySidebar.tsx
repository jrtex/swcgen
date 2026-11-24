import { ABILITIES, ABILITY_ABBR } from '../../model/types';
import { fmtMod } from '../../rules';
import { href } from '../../router';
import { useCharacter } from '../../store/useCharacter';
import { useT } from '../../aliases/useT';

function Stat({ label, value }: { label: string; value: string | number | null }) {
  return (
    <div className="rounded-md border border-line bg-bg/50 px-2 py-1.5 text-center">
      <div className="label text-[10px]">{label}</div>
      <div className="font-mono text-lg">{value ?? '—'}</div>
    </div>
  );
}

export default function SummarySidebar() {
  const { c, d, issues } = useCharacter();
  const t = useT();
  const errors = issues.filter((i) => i.severity === 'error').length;
  return (
    <aside className="panel space-y-4 p-4">
      <div>
        <div className="label">Character</div>
        <div className="truncate text-lg font-semibold">{c.details.name || 'Unnamed'}</div>
        <div className="text-sm text-muted">
          Level {c.level} {t([d.species?.id, d.cls?.id].filter(Boolean).join(' ')) || '—'}
          {d.background && <> · {t(d.background.id)}</>}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {ABILITIES.map((a) => {
          const line = d.abilities[a];
          return (
            <div key={a} className="rounded-md border border-line bg-bg/50 px-2 py-1.5 text-center">
              <div className="label text-[10px]">{ABILITY_ABBR[a]}</div>
              <div className="font-mono text-lg leading-tight">{line.total ?? '—'}</div>
              <div className="font-mono text-xs text-accent">{line.total === null ? '' : fmtMod(line.mod)}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <Stat label="HP" value={d.hp} />
        <Stat label="AC" value={d.abilitiesComplete ? d.ac.value : null} />
        <Stat label="Speed" value={d.speed} />
        <Stat label="Init" value={d.abilitiesComplete ? fmtMod(d.initiative) : null} />
        <Stat label="Prof" value={fmtMod(d.proficiencyBonus)} />
        <Stat label="Pass. Perc" value={d.abilitiesComplete ? d.passivePerception : null} />
      </div>

      {d.casting && (
        <div className="text-sm">
          <div className="label mb-1">{t(d.casting.type)} casting</div>
          <div>
            {t(d.casting.type)} points: <span className="font-mono text-accent">{d.abilitiesComplete ? d.casting.points : '—'}</span>
          </div>
          <div>
            Powers: <span className="font-mono">{d.powers.length}/{d.casting.powersKnown}</span>
          </div>
        </div>
      )}

      <div className="text-sm">
        <div className="label mb-1">Proficient skills</div>
        <div className="text-muted">
          {d.skills.filter((s) => s.proficient).map((s) => `${s.name}${s.expertise ? '★' : ''}`).join(', ') || '—'}
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-line pt-3">
        <div className={`text-sm ${errors ? 'text-warn' : 'text-ok'}`}>
          {errors ? `${errors} item${errors > 1 ? 's' : ''} need attention` : 'Character complete ✓'}
        </div>
        <a href={href.sheet(c.id)} className="btn btn-primary">
          View character sheet →
        </a>
      </div>
    </aside>
  );
}
