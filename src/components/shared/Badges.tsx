import { Children, type ReactNode } from 'react';
import { useT } from '../../aliases/useT';

const TONES = {
  accent: 'border-accent/50 text-accent',
  warn: 'border-warn/60 text-warn',
  ok: 'border-ok/60 text-ok',
  muted: 'border-line text-muted',
} as const;

export function Badge({ tone = 'muted', children, title }: { tone?: keyof typeof TONES; children: ReactNode; title?: string }) {
  const t = useT();
  return (
    <span className={`badge ${TONES[tone]}`} title={title && t(title)}>
      {Children.map(children, (n) => (typeof n === 'string' ? t(n) : n))}
    </span>
  );
}

export function IssueList({ issues }: { issues: { severity: 'error' | 'warning'; message: string }[] }) {
  const t = useT();
  if (!issues.length) return null;
  return (
    <ul className="space-y-1 rounded-md border border-warn/40 bg-warn/5 p-3 text-sm" role="status">
      {issues.map((i, n) => (
        <li key={n} className={i.severity === 'error' ? 'text-warn' : 'text-muted'}>
          {i.severity === 'error' ? '▲ ' : '• '}
          {t(i.message)}
        </li>
      ))}
    </ul>
  );
}
