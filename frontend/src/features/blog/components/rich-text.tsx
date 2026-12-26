import { Info, Lightbulb, TriangleAlert } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';
import type { components } from '@/lib/api/schema';
import { cn } from '@/lib/utils';
import { headingsOf, textOf, type RichNode } from '../utils/outline';

type Picture = components['schemas']['PostPictureResponse'];
type Mark = NonNullable<RichNode['marks']>[number];

const tones = {
    NOTE: { icon: Info, look: 'bg-info-soft [&>svg]:text-info' },
    TIP: { icon: Lightbulb, look: 'bg-secondary [&>svg]:text-brand-text' },
    WARNING: {
        icon: TriangleAlert,
        look: 'bg-warning-soft [&>svg]:text-warning',
    },
};

/** An address on the web over https, or a page of this site. The server checked it too. */
const isInternal = (href: string) => /^\/(?![/\\])/.test(href);
const isExternal = (href: string) => /^https:\/\//i.test(href);

/**
 * Draws the tree of an article as React elements. Nothing in it ever becomes HTML by itself, and a
 * node or mark that is not named here is not drawn. Works on the server and without JavaScript.
 */
export function RichText({
    content,
    pictures,
    className,
}: {
    content: RichNode;
    pictures: Picture[];
    className?: string;
}) {
    const ids = headingsOf(content).map(({ id }) => id);
    const byId = new Map(pictures.map((picture) => [picture.id, picture]));

    function children(node: RichNode): ReactNode {
        return (node.content ?? []).map((child, i) => (
            <Fragment key={i}>{draw(child)}</Fragment>
        ));
    }

    function draw(node: RichNode): ReactNode {
        switch (node.type) {
            case 'text':
                return (node.marks ?? []).reduceRight<ReactNode>(
                    mark,
                    node.text,
                );
            case 'hardBreak':
                return <br />;
            case 'paragraph':
                return <p>{children(node)}</p>;
            case 'heading': {
                if (!textOf(node).trim()) return null;
                const Level = `h${node.attrs?.level ?? 2}` as
                    'h2' | 'h3' | 'h4';
                return (
                    <Level
                        id={ids.shift()}
                        className="scroll-mt-20 outline-none"
                    >
                        {children(node)}
                    </Level>
                );
            }
            case 'bulletList':
                return <ul>{children(node)}</ul>;
            case 'orderedList':
                return <ol start={node.attrs?.start}>{children(node)}</ol>;
            case 'listItem':
                return <li>{children(node)}</li>;
            case 'blockquote':
                return <blockquote>{children(node)}</blockquote>;
            case 'callout': {
                const { icon: Icon, look } = tones[node.attrs?.tone ?? 'NOTE'];
                return (
                    <aside
                        className={cn(
                            'flex gap-4 rounded-3xl p-5 md:px-6',
                            look,
                        )}
                    >
                        <Icon aria-hidden className="mt-1 size-5 shrink-0" />
                        <div className="grid min-w-0 gap-3 font-semibold">
                            {children(node)}
                        </div>
                    </aside>
                );
            }
            case 'image':
                return figure(node);
            case 'table':
                return (
                    <div className="overflow-x-auto">
                        <table>
                            <tbody>{children(node)}</tbody>
                        </table>
                    </div>
                );
            case 'tableRow':
                return <tr>{children(node)}</tr>;
            case 'tableHeader':
                return <th>{children(node)}</th>;
            case 'tableCell':
                return <td>{children(node)}</td>;
            case 'horizontalRule':
                return <hr />;
            default:
                return null;
        }
    }

    function figure({ attrs }: RichNode) {
        const picture = byId.get(attrs?.imageId ?? '');
        if (!picture) return null;
        return (
            <figure>
                {/* eslint-disable-next-line @next/next/no-img-element -- redirects to a signed link, which the optimizer could not cache */}
                <img
                    src={picture.url}
                    width={picture.width}
                    height={picture.height}
                    alt={attrs?.alt ?? ''}
                    loading="lazy"
                    className="mx-auto h-auto max-h-[42rem] w-auto max-w-full rounded-3xl"
                />
                {attrs?.caption && (
                    <figcaption className="text-muted-foreground mt-2 text-center text-sm">
                        {attrs.caption}
                    </figcaption>
                )}
            </figure>
        );
    }

    return (
        <div
            className={cn(
                'grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6 text-[1.125rem] leading-[1.8] break-words',
                '[&_h2]:mt-6 [&_h2]:text-[1.75rem] [&_h2]:leading-snug [&_h3]:mt-3 [&_h3]:text-[1.375rem] [&_h3]:leading-snug [&_h4]:text-lg',
                '[&_li]:mt-1.5 [&_ol]:list-decimal [&_ol]:pl-6 [&_strong]:font-extrabold [&_ul]:list-disc [&_ul]:pl-6',
                '[&_blockquote]:border-brand [&_blockquote]:grid [&_blockquote]:gap-3 [&_blockquote]:border-l-4 [&_blockquote]:pl-5 [&_blockquote]:italic',
                '[&_th]:bg-muted [&_table]:w-full [&_table]:text-base [&_td]:border [&_td]:px-3 [&_td]:py-2 [&_td]:align-top [&_th]:border [&_th]:px-3 [&_th]:py-2 [&_th]:text-left',
                className,
            )}
        >
            {children(content)}
        </div>
    );
}

function mark(inner: ReactNode, { type, attrs }: Mark): ReactNode {
    if (type === 'bold') return <strong>{inner}</strong>;
    if (type === 'italic') return <em>{inner}</em>;
    const href = attrs?.href ?? '';
    const look = 'text-brand-text underline underline-offset-4';
    if (type === 'link' && isInternal(href))
        return (
            <a href={href} className={look}>
                {inner}
            </a>
        );
    if (type === 'link' && isExternal(href))
        return (
            <a
                href={href}
                target="_blank"
                rel="nofollow ugc noopener noreferrer"
                className={look}
            >
                {inner}
            </a>
        );
    return inner;
}
