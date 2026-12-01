import { lazy, Suspense } from 'react';
import type { Components } from 'streamdown';
import { cn } from '@/lib/utils';

const Streamdown = lazy(() => import('streamdown').then(({ Streamdown: MarkdownRenderer }) => ({ default: MarkdownRenderer })));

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
  a: ({ node: _node, children, href, ...props }) => (
    <a
      {...props}
      href={href}
      dir="auto"
      target="_blank"
      rel="noopener noreferrer"
      className="break-all font-medium text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
    >
      {children}
    </a>
  ),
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
        {content}
      </Streamdown>
    </Suspense>
  </div>
);
