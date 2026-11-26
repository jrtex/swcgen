import { useRef } from 'react';
import { href, navigate } from '../../router';
import { useStore } from '../../store';

/**
 * Imports a character file (into `campaignId`, if given) or a whole campaign
 * file, then opens what was imported. Errors are reported through `onError`.
 */
export function ImportButton({
  campaignId = null,
  label = 'Import JSON',
  onError,
}: {
  campaignId?: string | null;
  label?: string;
  onError: (message: string | null) => void;
}) {
  const importJson = useStore((s) => s.importJson);
  const fileRef = useRef<HTMLInputElement>(null);

  const onImport = async (f: File | undefined) => {
    if (!f) return;
    try {
      const r = importJson(await f.text(), campaignId);
      onError(null);
      navigate(r.kind === 'campaign' ? href.campaign(r.id) : href.sheet(r.id));
    } catch (e) {
      onError(`Couldn't import ${f.name}: ${(e as Error).message}`);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <>
      <button className="btn" onClick={() => fileRef.current?.click()}>
        {label}
      </button>
      <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => onImport(e.target.files?.[0])} />
    </>
  );
}
