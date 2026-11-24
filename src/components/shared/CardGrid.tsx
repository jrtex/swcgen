import type { ReactNode } from 'react';
import { useT } from '../../aliases/useT';

export interface CardItem {
  id: string;
  title: string;
  subtitle?: ReactNode;
  disabled?: boolean;
  badge?: ReactNode;
}

export default function CardGrid({
  items,
  selected,
  onSelect,
  label,
}: {
  items: CardItem[];
  selected: string | null;
  onSelect: (id: string) => void;
  label: string;
}) {
  const t = useT();
  return (
    <div role="radiogroup" aria-label={t(label)} className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((it) => {
        const on = it.id === selected;
        return (
          <button
            key={it.id}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={it.disabled}
            onClick={() => onSelect(it.id)}
            className={`group rounded-lg border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${
              on ? 'border-accent bg-accent/10 shadow-[0_0_0_1px_rgb(var(--accent))]' : 'border-line bg-panel hover:border-accent/70'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <span className={`font-semibold ${on ? 'text-accent' : ''}`}>{t(it.title)}</span>
              {it.badge}
            </div>
            {it.subtitle && <div className="mt-1 text-xs text-muted">{typeof it.subtitle === 'string' ? t(it.subtitle) : it.subtitle}</div>}
          </button>
        );
      })}
    </div>
  );
}
