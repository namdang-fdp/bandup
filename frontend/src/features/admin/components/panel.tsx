import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/** The bento of a page. It follows its own width, as the sidebar takes more or less of the window. */
export const Bento = ({ children }: { children: ReactNode }) => (
    <div className="@container">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 @3xl:grid-cols-6">
            {children}
        </div>
    </div>
);

const spans = {
    2: '@3xl:col-span-2',
    3: '@3xl:col-span-3',
    4: '@3xl:col-span-4',
    6: '@3xl:col-span-6',
};

/** One question of the page and its answer. */
export function Panel({
    title,
    hint,
    link,
    actions,
    span = 6,
    className,
    children,
}: {
    title: string;
    /** What the numbers count, when the title does not say. */
    hint?: ReactNode;
    link?: { href: string; text: string };
    actions?: ReactNode;
    /** Of six columns. */
    span?: keyof typeof spans;
    className?: string;
    children: ReactNode;
}) {
    return (
        <Card
            className={cn(
                'enter min-w-0 gap-5 p-5 md:p-6',
                spans[span],
                className,
            )}
        >
            <div className="grid gap-1">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <h2 className="min-w-0 flex-1 text-xl">{title}</h2>
                    {actions}
                    {link && (
                        <Button variant="link" className="h-auto px-0" asChild>
                            <Link href={link.href}>{link.text}</Link>
                        </Button>
                    )}
                </div>
                {hint && (
                    <p className="text-muted-foreground font-medium text-pretty">
                        {hint}
                    </p>
                )}
            </div>
            {children}
        </Card>
    );
}

/** The one number of a panel and what it means. */
export const Figure = ({
    value,
    text,
    small = false,
}: {
    value: ReactNode;
    text: ReactNode;
    small?: boolean;
}) => (
    <p className="min-w-0">
        <strong
            className={cn(
                'font-heading block leading-tight font-extrabold break-words',
                small ? 'text-2xl' : 'text-4xl md:text-5xl',
            )}
        >
            {value}{' '}
        </strong>
        <span className="text-muted-foreground font-semibold">{text}</span>
    </p>
);

export const Nothing = ({ children }: { children: ReactNode }) => (
    <p className="text-muted-foreground py-2 font-semibold text-pretty">
        {children}
    </p>
);
