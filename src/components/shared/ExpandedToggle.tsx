import { useStore } from '../../store';

export default function ExpandedToggle() {
  const on = useStore((s) => s.settings.includeExpanded);
  const set = useStore((s) => s.setSettings);
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
      <input
        type="checkbox"
        className="accent-[rgb(var(--accent))]"
        checked={on}
        onChange={(e) => set({ includeExpanded: e.target.checked })}
      />
      Include Expanded Content
    </label>
  );
}
