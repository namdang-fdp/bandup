import { memo } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/utils';

const components: Components = {
    a: ({ href, children }) =>
        href ? (
            <a
                href={href}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="text-brand-text underline underline-offset-4"
            >
                {children}
            </a>
        ) : (
            <span>{children}</span>
        ),
    // A picture on someone else's server would tell them who is reading.
    img: ({ alt }) => <span>{alt}</span>,
    table: ({ children }) => (
        <div className="overflow-x-auto">
            <table>{children}</table>
        </div>
    ),
};

const safeUrl = (url: string) =>
    /^(https?:\/\/|mailto:)/i.test(url) ? url : undefined;

/**
 * Text written by any user: HTML shows as text, links open apart, images do not load.
 * Remembered, because a test page draws all its text again with every letter that is typed.
 */
export const Markdown = memo(function Markdown({
    children,
    className,
}: {
    children: string;
    className?: string;
}) {
    return (
        <div
            className={cn(
                '[&_th]:bg-muted grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 leading-relaxed break-words [&_blockquote]:border-l-4 [&_blockquote]:pl-4 [&_code]:font-mono [&_code]:text-[0.9em] [&_h1]:text-xl [&_h2]:text-lg [&_h3]:font-extrabold [&_h4]:font-extrabold [&_li]:mt-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_pre]:overflow-x-auto [&_strong]:font-extrabold [&_table]:w-full [&_td]:border [&_td]:px-3 [&_td]:py-1.5 [&_th]:border [&_th]:px-3 [&_th]:py-1.5 [&_th]:text-left [&_ul]:list-disc [&_ul]:pl-6',
                className,
            )}
        >
            <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                urlTransform={safeUrl}
                components={components}
            >
                {children}
            </ReactMarkdown>
        </div>
    );
});
