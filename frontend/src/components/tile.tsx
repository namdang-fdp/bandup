import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { IconTile } from '@/components/exam/exam-labels';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/** A card of a dashboard: what it is about, the way to the whole of it, and the short of it. */
export function Tile({
    look,
    title,
    link,
    className,
    children,
}: {
    look: ComponentProps<typeof IconTile>;
    title: string;
    link?: { href: string; text: string };
    className?: string;
    children: ReactNode;
}) {
    return (
        <Card
            className={cn('enter h-full min-w-0 gap-5 p-5 md:p-6', className)}
        >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <IconTile {...look} />
                <h2 className="min-w-0 flex-1 text-xl">{title}</h2>
                {link && (
                    <Button variant="link" className="h-auto px-0" asChild>
                        <Link href={link.href}>{link.text}</Link>
                    </Button>
                )}
            </div>
            {children}
        </Card>
    );
}

/** What to say while there is nothing to show, and how to change that. */
export const TileEmpty = ({
    text,
    href,
    action,
}: {
    text: string;
    href: string;
    action: string;
}) => (
    <div className="grid flex-1 content-center justify-items-start gap-4">
        <p className="text-muted-foreground font-semibold text-pretty">
            {text}
        </p>
        <Button variant="outline" asChild>
            <Link href={href}>{action}</Link>
        </Button>
    </div>
);
