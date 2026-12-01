import { lazy, Suspense } from 'react';
import type { Components } from 'streamdown';
import { Facebook, Instagram } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CREATOR_SOCIAL_LINKS } from '@/lib/socialLinks';
import { sanitizeAiResponse } from '@/lib/aiResponse';

const Streamdown = lazy(() => import('streamdown').then(({ Streamdown: MarkdownRenderer }) => ({ default: MarkdownRenderer })));

const TikTokIcon = () => (
  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-4.22-4.43V2h-3.8v13.67a2.9 2.9 0 1 1-2.9-2.9c.3 0 .59.05.86.13V9.03a6.8 6.8 0 0 0-.86-.06 6.7 6.7 0 1 0 6.7 6.7V8.6a8.5 8.5 0 0 0 4.22 1.12V5.93c.01.25.01.5 0 .76Z" />
  </svg>
);

const components: Components = {
  h1: ({ node: _node, children, ...props }) => (
    <h2 {...props} className="mb-3 mt-5 text-lg font-bold leading-snug first:mt-0 sm:text-xl">{children}</h2>
  ),
  h2: ({ node: _node, children, ...props }) => (
    <h2 {...props} className="mb-3 mt-5 text-base font-bold leading-snug first:mt-0 sm:text-lg">{children}</h2>
  ),
  h3: ({ node: _node, children, ...props }) => (
    <h3 {...props} className="mb-2 mt-4 text-sm font-bold leading-snug first:mt-0 sm:text-base">{children}</h3>
  ),
  p: ({ node: _node, children, ...props }) => <p {...props} className="my-2 leading-7 first:mt-0 last:mb-0">{children}</p>,
  ul: ({ node: _node, children, ...props }) => <ul {...props} className="my-3 list-disc space-y-1.5 ps-6">{children}</ul>,
  ol: ({ node: _node, children, ...props }) => <ol {...props} className="my-3 list-decimal space-y-1.5 ps-6">{children}</ol>,
  li: ({ node: _node, children, ...props }) => <li {...props} className="ps-1 leading-7 marker:text-primary">{children}</li>,
  blockquote: ({ node: _node, children, ...props }) => (
    <blockquote {...props} className="my-4 rounded-e-lg border-s-4 border-primary bg-primary/5 px-4 py-2">{children}</blockquote>
  ),
  a: ({ node: _node, children, href, ...props }) => {
    const socialIcon = href === CREATOR_SOCIAL_LINKS.instagram
      ? <Instagram className="h-4 w-4 shrink-0" aria-hidden="true" />
      : href === CREATOR_SOCIAL_LINKS.facebook
        ? <Facebook className="h-4 w-4 shrink-0" aria-hidden="true" />
        : href === CREATOR_SOCIAL_LINKS.tiktok
          ? <TikTokIcon />
          : null;

    return (
      <a
        {...props}
        href={href}
        dir="auto"
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          'font-medium text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary',
          socialIcon ? 'inline-flex items-center gap-1.5' : 'break-all',
        )}
      >
        {socialIcon}
        {children}
      </a>
    );
  },
  table: ({ node: _node, children, ...props }) => (
    <div className="my-4 w-full overflow-x-auto rounded-lg border border-border">
      <table {...props} className="w-full min-w-max border-collapse text-start text-sm">{children}</table>
    </div>
  ),
  thead: ({ node: _node, children, ...props }) => (
    <thead {...props} className="bg-muted/70 font-semibold">{children}</thead>
  ),
  th: ({ node: _node, children, ...props }) => (
    <th {...props} className="border-b border-border px-3 py-2 text-start font-semibold">{children}</th>
  ),
  td: ({ node: _node, children, ...props }) => (
    <td {...props} className="border-t border-border/70 px-3 py-2 align-top">{children}</td>
  ),
  code: ({ node: _node, children, className, ...props }) => (
    <code {...props} className={cn('rounded bg-muted px-1.5 py-0.5 text-[0.9em]', className)}>{children}</code>
  ),
  pre: ({ node: _node, children, ...props }) => (
    <pre {...props} className="my-3 overflow-x-auto rounded-lg bg-muted p-3 text-sm">{children}</pre>
  ),
  hr: () => <hr className="my-5 border-border" />,
};

interface AIResponseProps {
  content: string;
  className?: string;
}

export const AIResponse = ({ content, className }: AIResponseProps) => (
  <div dir="auto" className={cn('min-w-0 text-start [overflow-wrap:anywhere]', className)}>
    <Suspense fallback={<span aria-hidden="true" className="inline-block h-4 w-4 animate-pulse rounded bg-muted" />}>
      <Streamdown mode="static" dir="auto" skipHtml linkSafety={{ enabled: false }} components={components}>
        {sanitizeAiResponse(content)}
      </Streamdown>
    </Suspense>
  </div>
);
