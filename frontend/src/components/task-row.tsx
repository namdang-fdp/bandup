import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { IconTile } from '@/components/exam/exam-labels';
import { Button } from '@/components/ui/button';

/** One thing to do now, and the way into it. */
export function TaskRow({
    look,
    title,
    text,
    href,
    action,
}: {
    look: { icon: LucideIcon; color: string };
    title: string;
    text?: string;
    href: string;
    action: string;
}) {
    return (
        <div className="flex items-center gap-3 md:gap-4">
            <IconTile {...look} />
            <div className="min-w-0 flex-1">
                <p className="leading-snug font-extrabold break-words md:text-lg">
                    {title}
                </p>
                {text && (
                    <p className="text-muted-foreground text-sm font-semibold">
                        {text}
                    </p>
                )}
            </div>
            <Button variant="outline" asChild>
                <Link href={href} aria-label={`${action}: ${title}`}>
                    {action}
                </Link>
            </Button>
        </div>
    );
}
