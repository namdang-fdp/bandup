import { createContext, memo, use, type ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { markText, openGap, type TextMark } from '@/lib/exam/marked-text';
import { plainLines } from '@/lib/exam/passage-text';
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

const GapContext = createContext<ReactNode>(null);
/** Always the same component, or a field in it would lose the focus with every letter. */
const Gap = () => use(GapContext);
const withGap = { ...components, 'x-gap': Gap } as Components;

const safeUrl = (url: string) =>
    /^(https?:\/\/|mailto:)/i.test(url) ? url : undefined;

/**
 * Text written by any user: HTML shows as text, links open apart, images do not load.
 * Remembered, because a test page draws all its text again with every letter that is typed.
 */
export const Markdown = memo(function Markdown({
    children,
    className,
    marks,
    gap,
}: {
    children: string;
    className?: string;
    /** Parts of the text to stand out. Also tells of all letters where they are. */
    marks?: TextMark[];
    /** Stands where the text has its one blank. */
    gap?: ReactNode;
}) {
    const page = (
        <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            rehypePlugins={
                marks
                    ? [() => markText(marks)]
                    : gap !== undefined
                      ? [openGap]
                      : undefined
            }
            urlTransform={safeUrl}
            components={gap === undefined ? components : withGap}
        >
            {marks ? plainLines(children) : children}
        </ReactMarkdown>
    );
    return (
        <div
            className={cn(
                '[&_th]:bg-muted grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 leading-relaxed break-words [&_blockquote]:border-l-4 [&_blockquote]:pl-4 [&_code]:font-mono [&_code]:text-[0.9em] [&_h1]:text-xl [&_h2]:text-lg [&_h3]:font-extrabold [&_h4]:font-extrabold [&_li]:mt-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_pre]:overflow-x-auto [&_strong]:font-extrabold [&_table]:w-full [&_td]:border [&_td]:px-3 [&_td]:py-1.5 [&_th]:border [&_th]:px-3 [&_th]:py-1.5 [&_th]:text-left [&_ul]:list-disc [&_ul]:pl-6',
                className,
            )}
        >
            {gap === undefined ? (
                page
            ) : (
                <GapContext value={gap}>{page}</GapContext>
            )}
        </div>
    );
});
