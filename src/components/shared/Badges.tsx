import type { ReactNode } from 'react';

const TONES = {
  accent: 'border-accent/50 text-accent',
  warn: 'border-warn/60 text-warn',
  ok: 'border-ok/60 text-ok',
  muted: 'border-line text-muted',
} as const;

export function Badge({ tone = 'muted', children, title }: { tone?: keyof typeof TONES; children: ReactNode; title?: string }) {
  return (
    <span className={`badge ${TONES[tone]}`} title={title}>
      {children}
    </span>
  );
}

export function IssueList({ issues }: { issues: { severity: 'error' | 'warning'; message: string }[] }) {
  if (!issues.length) return null;
  return (
    <ul className="space-y-1 rounded-md border border-warn/40 bg-warn/5 p-3 text-sm" role="status">
      {issues.map((i, n) => (
        <li key={n} className={i.severity === 'error' ? 'text-warn' : 'text-muted'}>
          {i.severity === 'error' ? '▲ ' : '• '}
          {i.message}
        </li>
      ))}
    </ul>
  );
}
