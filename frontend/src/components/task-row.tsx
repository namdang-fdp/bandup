import { ArrowRight, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { IconTile } from '@/components/exam/exam-labels';

/** One thing to do now. All of it is the way into it. */
export function TaskRow({
    look,
    title,
    href,
    action,
}: {
    look: { icon: LucideIcon; color: string };
    title: string;
    href: string;
    action: string;
}) {
    return (
        <Link
            href={href}
            aria-label={`${action}: ${title}`}
            className="group bg-card focus-visible:ring-ring/50 flex items-center gap-3 rounded-2xl p-3 transition-shadow outline-none hover:shadow-md focus-visible:ring-[3px]"
        >
            <IconTile {...look} />
            <span className="min-w-0 flex-1">
                <span className="text-brand-text block text-sm font-bold">
                    {action}
                </span>
                <span className="line-clamp-2 leading-snug font-extrabold break-words">
                    {title}
                </span>
            </span>
            <ArrowRight
                aria-hidden
                className="text-brand-text size-5 shrink-0 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
            />
        </Link>
    );
}
