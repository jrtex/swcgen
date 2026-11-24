import { useMemo } from 'react';
import Markdown from 'react-markdown';
import { useT } from '../../aliases/useT';

/** Renders SW5e API markdown (traits, features, powers), with setting aliases applied. */
export default function RichText({ text, className = '' }: { text: string | null | undefined; className?: string }) {
  const t = useT();
  const body = useMemo(() => (text ? t(text.replace(/\r\n/g, '\n')) : ''), [t, text]);
  if (!body) return null;
  return (
    <div className={`prose-sw ${className}`}>
      <Markdown>{body}</Markdown>
    </div>
  );
}
