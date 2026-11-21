import Markdown from 'react-markdown';

/** Renders SW5e API markdown (traits, features, powers). */
export default function RichText({ text, className = '' }: { text: string | null | undefined; className?: string }) {
  if (!text) return null;
  return (
    <div className={`prose-sw ${className}`}>
      <Markdown>{text.replace(/\r\n/g, '\n')}</Markdown>
    </div>
  );
}
