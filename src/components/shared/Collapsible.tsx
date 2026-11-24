import { useState, type ReactNode } from 'react';
import { useT } from '../../aliases/useT';

export default function Collapsible({
  title,
  children,
  defaultOpen = false,
  right,
}: {
  title: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  right?: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const t = useT();
  return (
    <div className="rounded-md border border-line bg-panel2/40">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-medium hover:text-accent"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <span className="flex items-center gap-2">
          <span className={`text-xs text-muted transition ${open ? 'rotate-90' : ''}`}>▶</span>
          {typeof title === 'string' ? t(title) : title}
        </span>
        {right}
      </button>
      {open && <div className="border-t border-line px-3 pb-3">{children}</div>}
    </div>
  );
}
