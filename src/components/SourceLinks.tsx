import { ExternalLink } from 'lucide-react';

export type SourceLink = { name: string; url: string };

const URL_RE = /(https?:\/\/[^\s)]+)/g;

/** Plain text with any http(s) links made clickable. */
export function LinkifiedText({ text }: { text: string }) {
  return <>{text.split(URL_RE).map((part, i) => URL_RE.test(part) || part.startsWith('http')
    ? <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="text-primary underline break-all">{part}</a>
    : <span key={i}>{part}</span>)}</>;
}

export default function SourceLinks({ sources, title = 'المصادر' }: { sources?: SourceLink[]; title?: string }) {
  if (!sources?.length) return null;
  return <section className="border-t pt-4 space-y-2">
    <h3 className="font-semibold">📚 {title}</h3>
    <ul className="space-y-1 text-sm">
      {sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary underline"><ExternalLink className="h-3.5 w-3.5" />{s.name}</a></li>)}
    </ul>
  </section>;
}
