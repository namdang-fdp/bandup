import { Heart, MessageCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { PostSummary } from '../api/server';
import { PostMeta } from './post-meta';

/** One article in a list. The whole card leads to it. */
export function PostCard({ post }: { post: PostSummary }) {
    return (
        <Card className="group focus-within:ring-ring/50 relative gap-3 overflow-hidden p-5 transition-shadow focus-within:ring-[3px] hover:shadow-lg md:p-6">
            {post.cover && (
                <Cover
                    post={post}
                    className="-mx-5 -mt-5 mb-2 md:-mx-6 md:-mt-6"
                />
            )}
            <Tags tags={post.tags} />
            <h2 className="text-xl leading-snug text-balance break-words">
                <Address post={post} />
            </h2>
            <p className="text-muted-foreground line-clamp-3 text-[0.9375rem] break-words">
                {post.excerpt}
            </p>
            <div className="text-muted-foreground mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-1 text-sm">
                <p className="min-w-0 break-words">
                    <PostMeta post={post} />
                </p>
                <Counts post={post} />
            </div>
        </Card>
    );
}

/** The article a reviewer picked, wide and with its picture beside it. */
export function FeaturedPost({ post }: { post: PostSummary }) {
    const t = useTranslations('blog');
    return (
        <Card className="group focus-within:ring-ring/50 relative grid gap-6 p-5 transition-shadow focus-within:ring-[3px] hover:shadow-lg md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:items-center md:gap-8 md:p-8">
            <div className="grid justify-items-start gap-3 max-md:order-last">
                <Badge variant="secondary" className="text-[0.8125rem]">
                    {[t('featured'), post.tags[0]?.name]
                        .filter(Boolean)
                        .join(' · ')}
                </Badge>
                <h2 className="text-2xl leading-tight text-balance break-words md:text-[1.75rem]">
                    <Address post={post} />
                </h2>
                <p className="text-muted-foreground line-clamp-3 break-words">
                    {post.excerpt}
                </p>
                <p className="text-muted-foreground text-sm">
                    <PostMeta post={post} />
                </p>
            </div>
            <CoverOrBu post={post} />
        </Card>
    );
}

/** One more to read, below an article: no frame and no extract, only what it is about. */
export function NextPost({ post }: { post: PostSummary }) {
    return (
        <div className="group focus-within:ring-ring/50 relative grid gap-3 rounded-3xl focus-within:ring-[3px] focus-within:ring-offset-8">
            <div className="overflow-hidden rounded-3xl">
                <div className="ease-smooth-out transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none">
                    <CoverOrBu post={post} />
                </div>
            </div>
            <h3 className="font-heading text-xl leading-snug font-extrabold text-balance break-words">
                <Address post={post} />
            </h3>
            <p className="text-muted-foreground text-sm">
                <PostMeta post={post} />
            </p>
        </div>
    );
}

/** Its picture, or Bu for one without, so that they stand in line. */
const CoverOrBu = ({ post }: { post: PostSummary }) =>
    post.cover ? (
        <Cover post={post} className="rounded-3xl" />
    ) : (
        <div className="bg-brand-soft relative aspect-[1.91] rounded-3xl">
            <Image
                src="/bu-writing.svg"
                width={150}
                height={150}
                alt=""
                className="absolute inset-0 m-auto h-3/5 w-auto"
            />
        </div>
    );

/** Stretched over the card, so the title is the only link to read out. */
function Address({ post }: { post: PostSummary }) {
    return (
        <Link
            href={`/blog/${post.slug}`}
            prefetch={false}
            className="outline-none after:absolute after:inset-0"
        >
            {post.title}
        </Link>
    );
}

function Cover({ post, className }: { post: PostSummary; className?: string }) {
    const { url, width, height } = post.cover!;
    return (
        // eslint-disable-next-line @next/next/no-img-element -- redirects to a signed link, which the optimizer could not cache
        <img
            src={url}
            width={width}
            height={height}
            alt=""
            loading="lazy"
            className={cn(
                'aspect-[1.91] h-auto w-[-webkit-fill-available] max-w-none object-cover',
                className,
            )}
        />
    );
}

export function Tags({ tags }: { tags: PostSummary['tags'] }) {
    if (!tags.length) return null;
    return (
        <ul className="flex flex-wrap gap-1.5">
            {tags.map(({ slug, name }) => (
                <li key={slug}>
                    <Badge variant="outline" className="border-2">
                        {name}
                    </Badge>
                </li>
            ))}
        </ul>
    );
}

function Counts({ post }: { post: PostSummary }) {
    const t = useTranslations('blog');
    const counts = [
        [Heart, post.reactionCount, 'reactionCount'],
        [MessageCircle, post.commentCount, 'commentCount'],
    ] as const;
    return (
        <p className="flex gap-3">
            {counts.map(
                ([Icon, count, label]) =>
                    count > 0 && (
                        <span key={label} className="flex items-center gap-1">
                            <Icon aria-hidden className="size-4" />
                            <span aria-hidden>{count}</span>
                            <span className="sr-only">
                                {t(label, { count })}
                            </span>
                        </span>
                    ),
            )}
        </p>
    );
}
